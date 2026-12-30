'use strict';

function syncEnglishInput() {
  const locked = ws.forceEnglishInput === true;
  $('cmd').readOnly = locked;
  // A read-only textarea opts out of IME composition without disabling xterm's key handlers.
  for (const {term} of sessions.values()) term.textarea.readOnly = locked;
}

function editLockedCommand(cmd, operation, text = null) {
  // Apply one edit synchronously so Chromium keeps its selection and undo history.
  cmd.readOnly = false;
  try {
    document.execCommand(operation, false, text);
  } finally {
    cmd.readOnly = true;
  }
}

function lockedCommandKey(e, session) {
  const cmd = e.currentTarget;
  if (e.altKey || e.metaKey) return;

  const key = e.key.toLowerCase();
  const paste = e.ctrlKey && key === 'v' || e.shiftKey && e.key === 'Insert';
  if (paste) {
    e.preventDefault();
    post('pasteCommand', {id: session.id});
    return;
  }

  const cut = e.ctrlKey && key === 'x' || e.shiftKey && e.key === 'Delete';
  if (cut) {
    e.preventDefault();
    const selection = cmd.value.slice(cmd.selectionStart, cmd.selectionEnd);
    if (selection) {
      post('copy', {text: selection});
      editLockedCommand(cmd, 'delete');
    }
    return;
  }

  let operation;
  if (e.ctrlKey && key === 'z') operation = e.shiftKey ? 'redo' : 'undo';
  else if (e.ctrlKey && key === 'y') operation = 'redo';
  else if (e.key === 'Backspace') operation = 'delete';
  else if (e.key === 'Delete') operation = 'forwardDelete';
  else if (!e.ctrlKey && e.key.length === 1) operation = 'insertText';
  else return;

  e.preventDefault();
  editLockedCommand(cmd, operation, operation === 'insertText' ? e.key : null);
}

function pasteLockedCommand(session, text) {
  const cmd = $('cmd');
  if (session.id !== active || session.state !== 'live' || document.activeElement !== cmd || !cmd.readOnly) return;
  editLockedCommand(cmd, 'insertText', text.replace(/[\r\n]/g, ''));
}
