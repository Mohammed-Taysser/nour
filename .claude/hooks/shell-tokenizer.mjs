// Minimal shell tokenizer for the Bash guard (guard-bash.mjs): splits into segments on
// && || ; | & and newlines, honours single/double quotes and backslash escapes. Flags
// heredocs and command substitution because they can hide multi-line messages.
// Pure Node (no deps) so it runs the same on Windows and Linux.

const SEPARATORS = new Set(['\n', ';', '|', '&']);

function tokenize(command) {
  const state = { segments: [[]], current: '', inToken: false, quote: null };
  const flags = { heredoc: /<<-?\s*['"]?\w+/.test(command), subst: /\$\(|`/.test(command) };

  for (let i = 0; i < command.length; i++) {
    i = state.quote ? consumeQuoted(state, command, i) : consumeUnquoted(state, command, i);
  }

  pushToken(state);

  return { segments: state.segments.filter((segment) => segment.length), flags };
}

// Ends the token being read, if any. The tokenizer functions below return the index of the
// last character they used, so the caller's loop moves on from there.
function pushToken(state) {
  if (state.inToken) state.segments[state.segments.length - 1].push(state.current);

  state.current = '';
  state.inToken = false;
}

function consumeQuoted(state, command, index) {
  const char = command[index];

  if (char === state.quote) {
    state.quote = null;

    return index;
  }

  if (char === '\\' && state.quote === '"' && index + 1 < command.length) {
    state.current += command[index + 1];

    return index + 1;
  }

  state.current += char;

  return index;
}

function consumeUnquoted(state, command, index) {
  const char = command[index];

  if (char === "'" || char === '"') {
    state.quote = char;
    state.inToken = true;

    return index;
  }

  if (char === '\\' && index + 1 < command.length) {
    state.current += command[index + 1];
    state.inToken = true;

    return index + 1;
  }

  if (/\s/.test(char) && char !== '\n') {
    pushToken(state);

    return index;
  }

  if (SEPARATORS.has(char)) return consumeSeparator(state, command, index);

  state.current += char;
  state.inToken = true;

  return index;
}

function consumeSeparator(state, command, index) {
  const char = command[index];

  pushToken(state);

  if (state.segments[state.segments.length - 1].length) state.segments.push([]);

  // `&&` and `||` are one separator.
  return (char === '&' || char === '|') && command[index + 1] === char ? index + 1 : index;
}

export { tokenize };
