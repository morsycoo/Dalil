"""Redis-backed anonymous sessions for serverless deployments."""
from __future__ import annotations
import json, os, secrets, time
from contextlib import contextmanager
from typing import Any, Callable, Iterator
import httpx
from app.web.sessions import AnonymousSession, ConversationBusyError, ConversationEntry, SessionManager, SessionNotFoundError

class UpstashSessionManager(SessionManager):
    """Keep session/conversation state in Upstash across Vercel workers."""
    def __init__(self, **kwargs: Any) -> None:
        super().__init__(clock=time.time, **kwargs)
        self._service_factory: Callable[[], Any] | None = None
        self._url = (os.getenv("KV_REST_API_URL") or os.getenv("UPSTASH_REDIS_REST_URL") or "").rstrip("/")
        token = os.getenv("KV_REST_API_TOKEN") or os.getenv("UPSTASH_REDIS_REST_TOKEN")
        if not self._url or not token:
            raise RuntimeError("Upstash Redis environment variables are missing.")
        self._http = httpx.Client(timeout=httpx.Timeout(8, connect=3), headers={"Authorization": f"Bearer {token}"})
        self._prefix = "dalil:session:"
        self._lock_prefix = "dalil:conversation-lock:"

    def set_service_factory(self, factory: Callable[[], Any]) -> None:
        self._service_factory = factory

    def _cmd(self, *parts: str) -> Any:
        response = self._http.post(self._url, json=list(parts))
        response.raise_for_status()
        data = response.json()
        if "error" in data:
            raise RuntimeError("Upstash Redis command failed.")
        return data.get("result")

    def create_session(self) -> AnonymousSession:
        session = super().create_session()
        self._store(session)
        return session

    def get_session(self, session_id: str) -> AnonymousSession:
        raw = self._cmd("GET", self._prefix + session_id)
        if not isinstance(raw, str):
            with self._lock: self._sessions.pop(session_id, None)
            raise SessionNotFoundError("The session was not found.")
        try:
            data = json.loads(raw)
            factory = self._service_factory
            if factory is None: raise RuntimeError("Conversation service factory is not ready.")
            session = AnonymousSession(session_id, float(data["created_at"]), float(data["last_activity_at"]), close_requested_at=data.get("close_requested_at"))
            for saved in data.get("conversations", []):
                service = factory()
                for message in saved.get("messages", []):
                    if message.get("role") == "user":
                        service.conversation.add_user_message(message["content"], mode=message.get("mode"))
                    elif message.get("role") == "assistant":
                        service.conversation.add_assistant_message(message["content"], mode=message.get("mode"), status=message.get("status"), citations=tuple(message.get("citations", [])))
                service._continuation_available = bool(saved.get("continuation_available", False))
                entry = ConversationEntry(saved["conversation_id"], service, closing=bool(saved.get("closing", False)))
                entry.title = saved.get("title")
                session.conversations[entry.conversation_id] = entry
        except Exception as exc:
            self._cmd("DEL", self._prefix + session_id)
            raise SessionNotFoundError("The session was not found.") from exc
        now = time.time()
        if self._is_expired(session, now):
            self._cmd("DEL", self._prefix + session_id)
            raise SessionNotFoundError("The session was not found.")
        session.last_activity_at = now
        session.close_requested_at = None
        with self._lock: self._sessions[session_id] = session
        return session

    def _store(self, session: AnonymousSession) -> None:
        expires = min(session.created_at + self.absolute_ttl_seconds, session.last_activity_at + self.idle_ttl_seconds)
        ttl = max(1, int(expires - time.time()))
        with session.lock:
            conversations = [{"conversation_id": e.conversation_id, "title": getattr(e, "title", None), "closing": e.closing, "continuation_available": bool(e.service.continuation_available), "messages": [m.model_dump(mode="json", exclude_unset=True) for m in e.service.conversation.get_messages(include_system=False)]} for e in session.conversations.values()]
            data = {"created_at": session.created_at, "last_activity_at": session.last_activity_at, "close_requested_at": session.close_requested_at, "conversations": conversations}
        self._cmd("SET", self._prefix + session.session_id, json.dumps(data, ensure_ascii=False, separators=(",", ":")), "EX", str(ttl))

    def persist_session(self, session_id: str) -> None:
        # Persist the request's local object; do not reload Redis and overwrite mutations.
        with self._lock: session = self._sessions.get(session_id)
        if session is not None: self._store(session)

    def create_conversation(self, session_id: str, service_factory: Callable[[], Any]) -> ConversationEntry:
        entry = super().create_conversation(session_id, service_factory)
        self.persist_session(session_id)
        return entry

    def delete_conversation(self, session_id: str, conversation_id: str, *, blocking: bool = True) -> bool:
        deleted = super().delete_conversation(session_id, conversation_id, blocking=blocking)
        if deleted: self.persist_session(session_id)
        return deleted

    def delete_session(self, session_id: str) -> bool:
        removed = super().delete_session(session_id)
        self._cmd("DEL", self._prefix + session_id)
        return removed

    @contextmanager
    def conversation_operation(self, session_id: str, conversation_id: str, *, blocking: bool = True) -> Iterator[ConversationEntry]:
        key = self._lock_prefix + session_id + ":" + conversation_id
        token = secrets.token_urlsafe(18)
        if self._cmd("SET", key, token, "NX", "EX", "300") != "OK":
            raise ConversationBusyError("The conversation is busy.")
        try:
            with super().conversation_operation(session_id, conversation_id, blocking=blocking) as entry:
                yield entry
            self.persist_session(session_id)
        finally:
            self._cmd("EVAL", "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end", "1", key, token)

    def request_session_close(self, session_id: str) -> bool:
        result = super().request_session_close(session_id)
        if result: self.persist_session(session_id)
        return result
