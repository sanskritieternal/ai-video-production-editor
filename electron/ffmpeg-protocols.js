// Audit F-016: the files the export reads are local files the editor resolved itself (project folder paths and file:// urls).
// ffmpeg is told to read only local protocols for them, so a media file or playlist that names an http, ftp or tcp address
// inside itself (an .m3u8, an .sdp, a concat list line) cannot make the export reach out to the network or read another protocol.
const LOCAL_ONLY_INPUT_OPTION = '-protocol_whitelist file,pipe,fd,crypto,data';

/** Adds a local file as an input of a fluent-ffmpeg command, readable through local protocols only. */
const addLocalInput = (command, file, extraOptions = []) => command.input(file).inputOptions([LOCAL_ONLY_INPUT_OPTION, ...extraOptions]);

/** For a plain ffmpeg argument list: puts the local-only protocol list in front of every -i input (a pipe, a lavfi source and a concat list are unaffected). */
const localOnlyInputs = (args) => {
  const out = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '-i' && args[i - 2] !== '-protocol_whitelist') out.push('-protocol_whitelist', LOCAL_ONLY_INPUT_OPTION.split(' ')[1]);
    out.push(args[i]);
  }
  return out;
};

module.exports = { LOCAL_ONLY_INPUT_OPTION, addLocalInput, localOnlyInputs };
