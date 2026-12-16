(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const state = {
    conversationId: null,
    conversations: [],
    busy: false,
    activeRequests: new Set(),
    sessionReady: false,
    closing: false,
    mode: "general_chat"
  };

  const transcript = $("transcript");
  const messages = $("messages");
  const welcome = $("welcome");
  const input = $("message-input");
  const sendButton = $("send-button");
  const notice = $("notice");
  const toast = $("toast");
  const modeInputs = Array.from(
    document.querySelectorAll('input[name="chat-mode"]')
  );
  let toastTimer;
  let navigationVersion = 0;

  function setSelectedMode(mode) {
    state.mode = mode === "document_qa" ? "document_qa" : "general_chat";
    for (const option of modeInputs) {
      option.checked = option.value === state.mode;
    }
  }

  for (const option of modeInputs) {
    option.addEventListener("change", () => {
      if (option.checked) setSelectedMode(option.value);
    });
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {})
      }
    });

    let data = {};
    try { data = await response.json(); } catch (_) {}

    if (!response.ok) {
      const error = new Error(data.error || data.detail || `HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function showToast(message) {
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 4200);
  }

  function setConnection(connected, label) {
    $("connection-dot").classList.toggle("offline", !connected);
    $("connection-label").textContent = label;
  }

  function showNotice(message) {
    notice.textContent = message || "";
    notice.hidden = !message;
  }

  function isConversationBusy(conversationId) {
    return Boolean(
      conversationId && state.activeRequests.has(conversationId)
    );
  }

  function syncBusyUI() {
    const busy = isConversationBusy(state.conversationId);
    state.busy = busy;
    sendButton.disabled = busy || !state.sessionReady;
    input.disabled = false;
    $("send-label").textContent = busy
      ? "\u062c\u0627\u0631\u064a \u0627\u0644\u0625\u0631\u0633\u0627\u0644"
      : "\u0625\u0631\u0633\u0627\u0644";
  }

  function setBusy(busy, conversationId = state.conversationId) {
    if (conversationId) {
      if (busy) {
        state.activeRequests.add(conversationId);
      } else {
        state.activeRequests.delete(conversationId);
      }
    }
    syncBusyUI();
  }

  function scrollToLatest() {
    const nearBottom = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 160;
    if (nearBottom) transcript.scrollTop = transcript.scrollHeight;
  }

  function appendInlineMarkdown(parent, text) {
    const tokenPattern = /(`[^`]+`|\*\*[\s\S]+?\*\*|__[\s\S]+?__|\*[^*\n]+\*)/g;
    let cursor = 0;
    let match;

    while ((match = tokenPattern.exec(text)) !== null) {
      if (match.index > cursor) {
        parent.appendChild(document.createTextNode(text.slice(cursor, match.index)));
      }

      const token = match[0];
      let element;
      let value;

      if (token.startsWith("`")) {
        element = document.createElement("code");
        value = token.slice(1, -1);
        element.dir = "ltr";
      } else if (token.startsWith("**") || token.startsWith("__")) {
        element = document.createElement("strong");
        value = token.slice(2, -2);
      } else {
        element = document.createElement("em");
        value = token.slice(1, -1);
      }

      element.textContent = value;
      parent.appendChild(element);
      cursor = match.index + token.length;
    }

    if (cursor < text.length) {
      parent.appendChild(document.createTextNode(text.slice(cursor)));
    }
  }

  function renderMessageContent(body, content) {
    body.replaceChildren();

    const lines = String(content ?? "").replace(/\r\n?/g, "\n").split("\n");
    let paragraphLines = [];
    let activeList = null;
    let codeLines = [];
    let inCodeBlock = false;

    function flushParagraph() {
      if (paragraphLines.length === 0) return;

      const paragraph = document.createElement("p");
      paragraphLines.forEach((line, index) => {
        if (index > 0) paragraph.appendChild(document.createElement("br"));
        appendInlineMarkdown(paragraph, line);
      });
      body.appendChild(paragraph);
      paragraphLines = [];
    }

    function closeList() {
      activeList = null;
    }

    function flushCodeBlock() {
      const pre = document.createElement("pre");
      const code = document.createElement("code");
      pre.dir = "ltr";
      code.dir = "ltr";
      code.textContent = codeLines.join("\n");
      pre.appendChild(code);
      body.appendChild(pre);
      codeLines = [];
    }

    for (const line of lines) {
      if (/^\s*```/.test(line)) {
        flushParagraph();
        closeList();

        if (inCodeBlock) {
          flushCodeBlock();
          inCodeBlock = false;
        } else {
          inCodeBlock = true;
        }
        continue;
      }

      if (inCodeBlock) {
        codeLines.push(line);
        continue;
      }

      if (!line.trim()) {
        flushParagraph();
        closeList();
        continue;
      }

      const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
      if (heading) {
        flushParagraph();
        closeList();
        const element = document.createElement(`h${heading[1].length}`);
        appendInlineMarkdown(element, heading[2]);
        body.appendChild(element);
        continue;
      }

      const unordered = line.match(/^\s*[-+*]\s+(.+)$/);
      const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
      if (unordered || ordered) {
        flushParagraph();
        const listTag = unordered ? "ul" : "ol";

        if (!activeList || activeList.tagName.toLowerCase() !== listTag) {
          closeList();
          activeList = document.createElement(listTag);
          body.appendChild(activeList);
        }

        const item = document.createElement("li");
        appendInlineMarkdown(item, (unordered || ordered)[1]);
        activeList.appendChild(item);
        continue;
      }

      const quote = line.match(/^\s*&gt;\s?(.*)$/) || line.match(/^\s*>\s?(.*)$/);
      if (quote) {
        flushParagraph();
        closeList();
        const blockquote = document.createElement("blockquote");
        appendInlineMarkdown(blockquote, quote[1]);
        body.appendChild(blockquote);
        continue;
      }

      closeList();
      paragraphLines.push(line);
    }

    flushParagraph();
    closeList();

    if (inCodeBlock) {
      flushCodeBlock();
    }
  }
  function addMessage(role, content, options = {}) {
    const article = document.createElement("article");
    article.className = `message ${role}`;
    if (state.conversationId) {
      article.dataset.conversationId = state.conversationId;
    }

    const label = document.createElement("div");
    label.className = "message-role";
    label.textContent = role === "user" ? "\u0623\u0646\u062a" : "دليل";
    article.appendChild(label);

    if (options.mode) article.dataset.mode = options.mode;
    if (options.status) article.dataset.status = options.status;
    if (role === "assistant" && options.mode === "document_qa") {
      const modeLabel = document.createElement("div");
      modeLabel.className = "message-mode";
      modeLabel.textContent = "إجابة من المستندات";
      article.appendChild(modeLabel);

      if (options.status === "insufficient_evidence") {
        article.classList.add("insufficient-evidence");
        const statusLabel = document.createElement("div");
        statusLabel.className = "message-status insufficient-evidence-status";
        statusLabel.setAttribute("role", "status");
        statusLabel.setAttribute("aria-live", "polite");
        statusLabel.textContent = "الأدلة غير كافية";
        article.appendChild(statusLabel);
      }
    }

    const body = document.createElement("div");
    body.className = "message-content";
    body.dir = "auto";
    body.textContent = content;
    if (role === "assistant" && !options.pending) {
      renderMessageContent(body, content);
    }
    article.appendChild(body);

    if (
      role === "assistant" &&
      Array.isArray(options.citations) &&
      options.citations.length > 0
    ) {
      const citationSection = document.createElement("section");
      citationSection.className = "message-citations";
      citationSection.setAttribute("aria-label", "المصادر المستخدمة");

      const citationHeading = document.createElement("h3");
      citationHeading.textContent = "المصادر";
      citationSection.appendChild(citationHeading);

      const citationList = document.createElement("ul");
      for (const citation of options.citations) {
        const item = document.createElement("li");

        const evidenceId = document.createElement("strong");
        evidenceId.className = "citation-evidence";
        evidenceId.textContent = citation.evidence_id || "Evidence";
        item.appendChild(evidenceId);

        const fileName = document.createElement("span");
        fileName.className = "citation-file";
        fileName.textContent = citation.file_name || "";
        item.appendChild(fileName);

        const sectionPath = document.createElement("span");
        sectionPath.className = "citation-section";
        sectionPath.textContent = Array.isArray(citation.section_path)
          ? citation.section_path.join(" › ")
          : "";
        item.appendChild(sectionPath);

        citationList.appendChild(item);
      }

      citationSection.appendChild(citationList);
      article.appendChild(citationSection);
    }

    if (options.pending) {
      body.classList.add("pending");
      body.textContent = "\u062c\u0627\u0631\u064d \u062a\u062c\u0647\u064a\u0632 \u0627\u0644\u0631\u062f...";
      article.dataset.pending = "true";
    }

    if (role === "assistant" && !options.pending) {
      const actions = document.createElement("div");
      actions.className = "message-actions";
      const copy = document.createElement("button");
      copy.type = "button";
      copy.textContent = "\u0646\u0633\u062e \u0627\u0644\u0646\u0635";
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(content);
          showToast("\u062a\u0645 \u0646\u0633\u062e \u0627\u0644\u0646\u0635.");
        } catch (_) {
          showToast("\u062a\u0639\u0630\u0631 \u0627\u0644\u0646\u0633\u062e. \u064a\u0645\u0643\u0646\u0643 \u062a\u062d\u062f\u064a\u062f \u0627\u0644\u0646\u0635 \u0648\u0646\u0633\u062e\u0647 \u064a\u062f\u0648\u064a\u064b\u0627.");
        }
      });
      actions.appendChild(copy);

      if (options.continuationAvailable === true) {
        const continueButton = document.createElement("button");
        continueButton.type = "button";
        continueButton.className = "continue-answer-button";
        continueButton.textContent = "\u0643\u0645\u0651\u0644 \u0627\u0644\u0625\u062c\u0627\u0628\u0629";
        continueButton.addEventListener("click", () => {
          continueMessage(article, continueButton);
        });
        actions.appendChild(continueButton);
      }

      article.appendChild(actions);
    }

    messages.appendChild(article);
    welcome.hidden = true;
    scrollToLatest();
    return article;
  }

  function showWelcome() {
    messages.replaceChildren();
    welcome.hidden = false;
  }

  function readConversationPreferences() {
    try {
      const value = JSON.parse(
        localStorage.getItem("dalil-conversation-preferences-v1") || "{}"
      );
      return value && typeof value === "object" && !Array.isArray(value)
        ? value
        : {};
    } catch (_) {
      return {};
    }
  }

  function saveConversationPreferences(preferences) {
    try {
      localStorage.setItem(
        "dalil-conversation-preferences-v1",
        JSON.stringify(preferences)
      );
      return true;
    } catch (_) {
      showToast("تعذر حفظ خيارات المحادثة في هذا المتصفح.");
      return false;
    }
  }

  function getConversationTitle(id, fallback) {
    const preferences = readConversationPreferences();
    return preferences[id]?.title || fallback || "\u0645\u062d\u0627\u062f\u062b\u0629 \u062c\u062f\u064a\u062f\u0629";
  }

  function renameConversation(item) {
    const id = item.conversation_id;
    const currentTitle = getConversationTitle(id, item.title);
    const nextTitle = window.prompt("اكتب الاسم الجديد للمحادثة:", currentTitle);
    if (nextTitle === null) return;

    const title = nextTitle.trim();
    if (!title) {
      showToast("اسم المحادثة لا يمكن أن يكون فارغًا.");
      return;
    }

    const preferences = readConversationPreferences();
    preferences[id] = { ...(preferences[id] || {}), title };
    if (!saveConversationPreferences(preferences)) return;

    if (state.conversationId === id) {
      $("current-title").textContent = title;
    }
    renderConversationList();
  }

  function toggleConversationPin(item) {
    const id = item.conversation_id;
    const preferences = readConversationPreferences();
    const current = preferences[id] || {};
    const pinned = current.pinned !== true;

    preferences[id] = { ...current, pinned };
    if (!saveConversationPreferences(preferences)) return;

    renderConversationList();
    showToast(pinned ? "تم تثبيت المحادثة." : "تم إلغاء تثبيت المحادثة.");
  }

  async function deleteConversationFromList(item) {
    const id = item.conversation_id;

    if (isConversationBusy(id)) {
      showToast("\u0627\u0646\u062a\u0638\u0631 \u062d\u062a\u0649 \u064a\u0646\u062a\u0647\u064a \u0627\u0644\u0631\u062f \u0642\u0628\u0644 \u062d\u0630\u0641 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0629.");
      return;
    }

    if (!window.confirm("\u0647\u0644 \u062a\u0631\u064a\u062f \u062d\u0630\u0641 \u0647\u0630\u0647 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0629\u061f")) return;

    const wasActive = state.conversationId === id;
    try {
      await api(`/api/conversations/${encodeURIComponent(id)}`, {
        method: "DELETE"
      });

      const preferences = readConversationPreferences();
      delete preferences[id];
      saveConversationPreferences(preferences);

      if (wasActive) {
        navigationVersion += 1;
        state.conversationId = null;
        messages.replaceChildren();
        setSelectedMode("general_chat");
        $("current-title").textContent = "\u0645\u062d\u0627\u062f\u062b\u0629 \u062c\u062f\u064a\u062f\u0629";
        showWelcome();
        syncBusyUI();
      }

      await refreshConversations();

      if (wasActive) {
        closeSidebar();
        transcript.scrollTop = 0;
      }

      showToast("\u062a\u0645 \u062d\u0630\u0641 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0629.");
    } catch (error) {
      handleError(error, "\u062a\u0639\u0630\u0631 \u062d\u0630\u0641 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0629.");
    }
  }
  function renderConversationList() {
    const list = $("conversation-list");
    const preferences = readConversationPreferences();
    list.replaceChildren();

    const conversations = [...state.conversations].sort((left, right) => {
      const leftPinned = preferences[left.conversation_id]?.pinned === true;
      const rightPinned = preferences[right.conversation_id]?.pinned === true;
      return Number(rightPinned) - Number(leftPinned);
    });

    for (const item of conversations) {
      const id = item.conversation_id;
      const preference = preferences[id] || {};
      const row = document.createElement("div");
      row.className = "conversation-row";

      const openButton = document.createElement("button");
      openButton.type = "button";
      openButton.className = "conversation-item";
      openButton.classList.toggle("active", id === state.conversationId);
      openButton.title = getConversationTitle(id, item.title);
      openButton.setAttribute("aria-current", id === state.conversationId ? "page" : "false");

      const title = document.createElement("span");
      title.className = "conversation-title";
      title.textContent = getConversationTitle(id, item.title);
      openButton.appendChild(title);

      if (preference.pinned === true) {
        const pinnedLabel = document.createElement("span");
        pinnedLabel.className = "conversation-pinned-label";
        pinnedLabel.textContent = "مثبّت";
        openButton.appendChild(pinnedLabel);
      }

      openButton.addEventListener("click", () => openConversation(id));

      const actions = document.createElement("div");
      actions.className = "conversation-actions";

      const menuButton = document.createElement("button");
      menuButton.type = "button";
      menuButton.className = "conversation-menu-trigger";
      menuButton.textContent = "\u270e";
      menuButton.title = "خيارات المحادثة";
      menuButton.setAttribute("aria-label", "خيارات المحادثة");
      menuButton.setAttribute("aria-expanded", "false");

      const menu = document.createElement("div");
      menu.className = "conversation-menu";
      menu.hidden = true;

      const addAction = (action, label, danger = false) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.conversationAction = action;
        button.textContent = label;
        if (danger) button.classList.add("danger");
        menu.appendChild(button);
      };

      addAction("rename", "إعادة التسمية");
      addAction(
        "pin",
        preference.pinned === true ? "إلغاء التثبيت" : "تثبيت المحادثة"
      );
      addAction("delete", "حذف المحادثة", true);

      menuButton.addEventListener("click", (event) => {
        event.stopPropagation();
        const willOpen = menu.hidden;
        list.querySelectorAll(".conversation-menu").forEach((otherMenu) => {
          otherMenu.hidden = true;
        });
        list.querySelectorAll(".conversation-menu-trigger").forEach((otherButton) => {
          otherButton.setAttribute("aria-expanded", "false");
        });
        menu.hidden = !willOpen;
        menuButton.setAttribute("aria-expanded", String(willOpen));
      });

      menu.addEventListener("click", async (event) => {
        const actionButton = event.target.closest("[data-conversation-action]");
        if (!actionButton) return;

        menu.hidden = true;
        menuButton.setAttribute("aria-expanded", "false");

        if (actionButton.dataset.conversationAction === "rename") {
          renameConversation(item);
        } else if (actionButton.dataset.conversationAction === "pin") {
          toggleConversationPin(item);
        } else if (actionButton.dataset.conversationAction === "delete") {
          await deleteConversationFromList(item);
        }
      });

      actions.append(menuButton, menu);
      row.append(openButton, actions);
      list.appendChild(row);
    }
  }
  async function refreshConversations() {
    const data = await api("/api/conversations");
    state.conversations = data.conversations || [];
    renderConversationList();
  }

  async function ensureSession() {
    try {
      await api("/api/conversations");
      state.sessionReady = true;
      return;
    } catch (error) {
      if (![401, 404].includes(error.status)) throw error;
    }

    await api("/api/session", { method: "POST" });
    state.sessionReady = true;
  }

  async function createConversation() {
    const navigation = ++navigationVersion;
    const data = await api("/api/conversations", {
      method: "POST",
      body: JSON.stringify({})
    });
    if (navigation !== navigationVersion) return;
    state.conversationId = data.conversation_id;
    syncBusyUI();
    $("current-title").textContent = getConversationTitle(data.conversation_id, data.title);
    showWelcome();
    await refreshConversations();
    closeSidebar();
    input.focus();
  }

  async function openConversation(id) {
    const navigation = ++navigationVersion;
    showNotice("");
    try {
      const data = await api(`/api/conversations/${encodeURIComponent(id)}`);
      if (navigation !== navigationVersion) return;
      state.conversationId = data.conversation_id;
      const lastModeMessage = [...(data.messages || [])]
        .reverse()
        .find((message) => message.mode);
      setSelectedMode(lastModeMessage?.mode || "general_chat");
      syncBusyUI();
      $("current-title").textContent = getConversationTitle(data.conversation_id, data.title);
      messages.replaceChildren();
      welcome.hidden = true;

      if (!data.messages || data.messages.length === 0) {
        showWelcome();
      } else {
        for (const message of data.messages) {
          addMessage(
            message.role === "user" ? "user" : "assistant",
            message.content,
            {
              continuationAvailable:
                message.role === "assistant" &&
                data.continuation_available === true &&
                message === data.messages[data.messages.length - 1],
              mode: message.mode,
              status: message.status,
              citations: message.citations
            }
          );
        }
      }
      renderConversationList();
      closeSidebar();
      transcript.scrollTop = transcript.scrollHeight;
    } catch (error) {
      if (navigation !== navigationVersion) return;
      handleError(error, "\u062a\u0639\u0630\u0631 \u0625\u0643\u0645\u0627\u0644 \u0627\u0644\u0639\u0645\u0644\u064a\u0629.");
    }
  }

  async function continueMessage(article, button) {
    const conversationId = article.dataset.conversationId || state.conversationId;
    if (
      !conversationId ||
      state.conversationId !== conversationId ||
      isConversationBusy(conversationId)
    ) return;

    const body = article.querySelector(".message-content");
    if (!body) return;

    const oldLabel = button.textContent;
    button.disabled = true;
    button.textContent = "\u062c\u0627\u0631\u064a \u0627\u0633\u062a\u0643\u0645\u0627\u0644...";
    setBusy(true, conversationId);
    showNotice("");

    try {
      const data = await api(
        `/api/conversations/${encodeURIComponent(conversationId)}/continue`,
        { method: "POST" }
      );

      if (state.conversationId === conversationId) {
        if (body.isConnected) {
          renderMessageContent(body, data.content || "");

          if (data.continuation_available === true) {
            button.textContent = "\u0643\u0645\u0651\u0644 \u0627\u0644\u0625\u062c\u0627\u0628\u0629";
            button.disabled = false;
          } else {
            button.remove();
          }
        } else {
          // Navigation may have replaced the original DOM node while the
          // continuation was running. Reload the current history instead of
          // mutating a detached message element.
          await openConversation(conversationId);
        }
      }

      await refreshConversations();
      if (state.conversationId === conversationId) {
        scrollToLatest();
      }
    } catch (error) {
      if (body.isConnected) {
        button.disabled = false;
        button.textContent = oldLabel;
      }
      if (state.conversationId === conversationId) {
        handleError(error, "\u062a\u0639\u0630\u0651\u0631 \u0627\u0633\u062a\u0643\u0645\u0627\u0644 \u0627\u0644\u0625\u062c\u0627\u0628\u0629.");
      }
    } finally {
      setBusy(false, conversationId);
    }
  }

  async function sendMessage(text, retryOptions = {}) {
    const content = text.trim();
    if (!content) return;

    const mode = retryOptions.mode || state.mode;
    if (
      retryOptions.conversationId &&
      state.conversationId !== retryOptions.conversationId
    ) return;
    if (isConversationBusy(state.conversationId)) return;

    if (!state.conversationId) {
      await createConversation();
    }

    const conversationId = retryOptions.conversationId || state.conversationId;
    if (
      !conversationId ||
      state.conversationId !== conversationId ||
      isConversationBusy(conversationId)
    ) return;

    input.value = "";
    resizeInput();
    const userArticle = retryOptions.reuseUserArticle &&
      retryOptions.reuseUserArticle.isConnected
        ? retryOptions.reuseUserArticle
        : addMessage("user", content);
    const pending = addMessage("assistant", "", { pending: true });
    setBusy(true, conversationId);
    showNotice("");

    try {
      const data = await api(
        `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ content, mode })
        }
      );

      pending.remove();

      if (state.conversationId !== conversationId) {
        await refreshConversations();
        return;
      }

      if (data.done) {
        if (getConversationTitle(conversationId, data.title)) $("current-title").textContent = getConversationTitle(conversationId, data.title);
        addMessage("assistant", data.content || "", {
          continuationAvailable: data.continuation_available === true,
          mode: data.mode,
          status: data.status,
          citations: data.citations
        });
        setConnection(true, "\u062c\u0627\u0647\u0632");
      } else {
        addMessage(
          "assistant",
          "\u062d\u062f\u062b \u062e\u0637\u0623. \u062d\u0627\u0648\u0644 \u0625\u0631\u0633\u0627\u0644 \u0631\u0633\u0627\u0644\u062a\u0643 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649."
        );
      }

      await refreshConversations();
    } catch (error) {
      pending.remove();

      if (state.conversationId !== conversationId) {
        await refreshConversations();
        return;
      }

      const failed = addMessage(
        "assistant",
        "\u0644\u0645 \u064a\u0645\u0643\u0646 \u0625\u0643\u0645\u0627\u0644 \u0627\u0644\u0637\u0644\u0628. \u062a\u062d\u0642\u0642 \u0645\u0646 \u0627\u0644\u0627\u062a\u0635\u0627\u0644 \u0648\u062d\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649."
      );

      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "text-button";
      retry.textContent = "\u0625\u0639\u0627\u062f\u0629 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629";
      retry.addEventListener("click", () => {
        failed.remove();
        sendMessage(content, {
          conversationId,
          reuseUserArticle: userArticle,
          mode
        });
      });

      const actions = document.createElement("div");
      actions.className = "message-actions";
      actions.appendChild(retry);
      failed.appendChild(actions);
      handleError(error, "\u062a\u0639\u0630\u0631 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0631\u0633\u0627\u0644\u0629.");
    } finally {
      setBusy(false, conversationId);
      if (state.conversationId === conversationId) {
        input.focus();
      }
    }
  }

  function handleError(error, fallback) {
    const message = error.status === 429
      ? "\u062a\u062c\u0627\u0648\u0632\u062a \u062d\u062f\u0648\u062f \u0627\u0644\u0637\u0644\u0628\u0627\u062a. \u0627\u0646\u062a\u0638\u0631 \u0642\u0644\u064a\u0644\u064b\u0627 \u062b\u0645 \u062d\u0627\u0648\u0644 \u0645\u062c\u062f\u062f\u064b\u0627."
      : error.status === 503
        ? "\u0627\u0644\u062e\u062f\u0645\u0629 \u063a\u064a\u0631 \u0645\u062a\u0627\u062d\u0629. \u062a\u0623\u0643\u062f \u0645\u0646 \u0623\u0646 \u0627\u0644\u0646\u0645\u0648\u0630\u062c \u064a\u0639\u0645\u0644 \u0628\u0634\u0643\u0644 \u0635\u062d\u064a\u062d."
        : error.status === 401 || error.status === 404
          ? "\u062a\u0639\u0630\u0631 \u0627\u0644\u0648\u0635\u0648\u0644 \u0644\u0644\u0645\u062d\u062a\u0648\u0649. \u062d\u0627\u0648\u0644 \u0628\u062f\u0621 \u0645\u062d\u0627\u062f\u062b\u0629 \u062c\u062f\u064a\u062f\u0629."
          : fallback;

    showNotice(message);
    setConnection(false, "\u063a\u064a\u0631 \u0645\u062a\u0635\u0644");
    showToast(message);
  }

  function resizeInput() {
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 180)}px`;
  }

  function closeSidebar() {
    $("sidebar").classList.remove("open");
  }

  $("composer").addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage(input.value);
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      $("composer").requestSubmit();
    }
  });
  input.addEventListener("input", resizeInput);

  document.querySelector(".brand").addEventListener("click", (event) => {
    event.preventDefault();
    navigationVersion += 1;
    state.conversationId = null;
    setSelectedMode("general_chat");
    showNotice("");
    messages.replaceChildren();
    showWelcome();
    $("current-title").textContent = "\u0645\u062d\u0627\u062f\u062b\u0629 \u062c\u062f\u064a\u062f\u0629";
    syncBusyUI();
    closeSidebar();
    transcript.scrollTop = 0;
    input.focus();
  });
  $("new-chat").addEventListener("click", async () => {
    try {
      await createConversation();
    } catch (error) {
      handleError(error, "\u062a\u0639\u0630\u0631 \u062d\u0630\u0641 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0629.");
    }
  });

  $("menu-toggle").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
  });

  document.querySelectorAll("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => {
      input.value = button.dataset.prompt || "";
      resizeInput();
      input.focus();
    });
  });

  $("end-session").addEventListener("click", async () => {
    if (state.activeRequests.size > 0 || state.closing) return;
    if (!confirm("\u0647\u0644 \u062a\u0631\u064a\u062f \u0625\u0646\u0647\u0627\u0621 \u0627\u0644\u062c\u0644\u0633\u0629 \u0648\u062d\u0630\u0641 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0627\u062a \u0627\u0644\u0645\u0624\u0642\u062a\u0629\u061f")) return;

    state.closing = true;
    try {
      await api("/api/session", { method: "DELETE" });
      state.sessionReady = false;
      state.conversationId = null;
      state.conversations = [];
      setSelectedMode("general_chat");
      renderConversationList();
      showWelcome();
      $("current-title").textContent = "\u0645\u062d\u0627\u062f\u062b\u0629 \u062c\u062f\u064a\u062f\u0629";
      await ensureSession();
      await createConversation();
      showToast("\u062a\u0645 \u0625\u0646\u0647\u0627\u0621 \u0627\u0644\u062c\u0644\u0633\u0629 \u0648\u0628\u062f\u0621 \u062c\u0644\u0633\u0629 \u062c\u062f\u064a\u062f\u0629.");
    } catch (error) {
      handleError(error, "\u062a\u0639\u0630\u0631 \u0625\u0646\u0647\u0627\u0621 \u0627\u0644\u062c\u0644\u0633\u0629.");
    } finally {
      state.closing = false;
    }
  });

  window.addEventListener("pagehide", (event) => {
    if (!event.persisted && state.sessionReady && !state.closing) {
      fetch("/api/session/close", {
        method: "POST",
        credentials: "same-origin",
        keepalive: true
      }).catch(() => {});
    }
  });

  async function init() {
    try {
      await ensureSession();
      await refreshConversations();
      setConnection(true, "\u062c\u0627\u0647\u0632");

      if (state.conversations.length) {
        await openConversation(state.conversations[0].conversation_id);
      } else {
        await createConversation();
      }
    } catch (error) {
      handleError(error, "\u062a\u0639\u0630\u0631 \u062a\u0634\u063a\u064a\u0644 \u0627\u0644\u062a\u0637\u0628\u064a\u0642. \u062a\u0623\u0643\u062f \u0645\u0646 \u0623\u0646 Dalil \u064a\u0639\u0645\u0644.");
    }
  }

  init();
})();
