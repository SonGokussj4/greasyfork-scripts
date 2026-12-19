
const HOVER_TOGGLE_DELAY_MS = 200;

let normalListeners = [];

// OPTIMIZATION: Only modify the specific menu button, preventing CSFD native scripts
// from freezing the browser by trying to open all native dropdowns at once.
function setHoverState(menuButton, isHovered) {
  if (isHovered) {
    menuButton.classList.add('hovered', 'active');
    document.body.classList.add('cc-menu-open');
  } else {
    menuButton.classList.remove('hovered', 'active');
    document.body.classList.remove('cc-menu-open');
  }
}

function clearNormalListeners() {
  normalListeners.forEach(({ el, type, handler }) => el.removeEventListener(type, handler));
  normalListeners = [];
}

function clearPendingTimeouts(timeoutState) {
  clearTimeout(timeoutState.hoverTimeout);
  clearTimeout(timeoutState.hideTimeout);
}

function bindHoverHandlers(menuButton, timeoutState) {
  clearNormalListeners();

  // OPTIMIZATION: We only need to listen on the parent wrapper.
  // 'mouseenter' and 'mouseleave' naturally cover child elements like the dropdown.
  const onEnter = () => {
    clearTimeout(timeoutState.hideTimeout);
    timeoutState.hoverTimeout = setTimeout(() => {
      setHoverState(menuButton, true);
    }, HOVER_TOGGLE_DELAY_MS);
  };

  const onLeave = () => {
    clearTimeout(timeoutState.hoverTimeout);
    timeoutState.hideTimeout = setTimeout(() => {
      setHoverState(menuButton, false);
    }, HOVER_TOGGLE_DELAY_MS);
  };

  menuButton.addEventListener('mouseenter', onEnter);
  menuButton.addEventListener('mouseleave', onLeave);
  normalListeners.push({ el: menuButton, type: 'mouseenter', handler: onEnter });
  normalListeners.push({ el: menuButton, type: 'mouseleave', handler: onLeave });
}

export function initializeSettingsMenuHover(menuButton) {
  if (typeof menuButton === 'string') {
    menuButton = document.querySelector(menuButton);
  }
  // Handle jQuery objects if they accidentally get passed
  if (!(menuButton instanceof Element) && menuButton && menuButton.jquery) {
    menuButton = menuButton[0];
  }

  if (!menuButton) return;

  let hoverTimeout;
  let hideTimeout;
  let pinnedOpen = false;
  let dragCleanup;
  const dropdown = menuButton.querySelector('.dropdown-content.cc-settings');
  const menuLink = menuButton.querySelector('.csfd-compare-menu');
  const originalDropdownParent = dropdown?.parentNode;
  const originalDropdownNextSibling = dropdown?.nextSibling || null;

  const timeoutState = {
    get hoverTimeout() {
      return hoverTimeout;
    },
    set hoverTimeout(value) {
      hoverTimeout = value;
    },
    get hideTimeout() {
      return hideTimeout;
    },
    set hideTimeout(value) {
      hideTimeout = value;
    },
  };

  const enableNormalHover = () => {
    if (pinnedOpen) return;
    bindHoverHandlers(menuButton, timeoutState);
  };

  const resetPinnedPosition = () => {
    if (!dropdown) return;
    dropdown.style.left = '';
    dropdown.style.right = '30px';
    dropdown.style.top = '30px';
  };

  const attachDropdownToBody = () => {
    if (!dropdown || dropdown.parentNode === document.body) return;
    document.body.appendChild(dropdown);
  };

  const restoreDropdownToMenu = () => {
    if (!dropdown || !originalDropdownParent || dropdown.parentNode === originalDropdownParent) return;

    if (originalDropdownNextSibling && originalDropdownNextSibling.parentNode === originalDropdownParent) {
      originalDropdownParent.insertBefore(dropdown, originalDropdownNextSibling);
      return;
    }

    originalDropdownParent.appendChild(dropdown);
  };

  const destroyDragBehavior = () => {
    if (typeof dragCleanup === 'function') {
      dragCleanup();
      dragCleanup = undefined;
    }
  };

  const enablePinnedDragging = () => {
    if (!dropdown) return;

    destroyDragBehavior();

    const dragHandle = dropdown.querySelector('.left-head');
    if (!dragHandle) return;

    const onMouseDown = (event) => {
      if (!pinnedOpen) return;
      if (event.button !== 0) return;
      if (event.target instanceof Element && event.target.closest('a, button, input, select, textarea, label')) return;

      event.preventDefault();
      const rect = dropdown.getBoundingClientRect();
      const startOffsetX = event.clientX - rect.left;
      const startOffsetY = event.clientY - rect.top;

      dropdown.style.right = 'auto';
      dropdown.style.left = `${rect.left}px`;
      dropdown.style.top = `${rect.top}px`;

      const onMouseMove = (moveEvent) => {
        const maxLeft = Math.max(0, window.innerWidth - rect.width);
        const maxTop = Math.max(0, window.innerHeight - rect.height);
        const nextLeft = Math.min(maxLeft, Math.max(0, moveEvent.clientX - startOffsetX));
        const nextTop = Math.min(maxTop, Math.max(0, moveEvent.clientY - startOffsetY));

        dropdown.style.left = `${nextLeft}px`;
        dropdown.style.top = `${nextTop}px`;
      };

      const onMouseUp = () => {
        window.removeEventListener('mousemove', onMouseMove, true);
        window.removeEventListener('mouseup', onMouseUp, true);
      };

      window.addEventListener('mousemove', onMouseMove, true);
      window.addEventListener('mouseup', onMouseUp, true);
    };

    dragHandle.addEventListener('mousedown', onMouseDown);
    dragCleanup = () => {
      dragHandle.removeEventListener('mousedown', onMouseDown);
    };
  };

  const openPinned = () => {
    pinnedOpen = true;
    clearPendingTimeouts(timeoutState);
    clearNormalListeners();
    attachDropdownToBody();
    dropdown?.classList.add('cc-settings-pinned-root');
    resetPinnedPosition();
    enablePinnedDragging();
    setHoverState(menuButton, true);
  };

  const closePinned = () => {
    pinnedOpen = false;
    clearPendingTimeouts(timeoutState);
    destroyDragBehavior();
    dropdown?.classList.remove('cc-settings-pinned-root');
    resetPinnedPosition();
    restoreDropdownToMenu();
    setHoverState(menuButton, false);
    enableNormalHover();
  };

  const togglePinned = () => {
    if (pinnedOpen) {
      closePinned();
      return false;
    }

    openPinned();
    return true;
  };

  menuButton.__ccSettingsMenuController = {
    openPinned,
    closePinned,
    togglePinned,
    isPinnedOpen() {
      return pinnedOpen;
    },
  };

  enableNormalHover();
}
