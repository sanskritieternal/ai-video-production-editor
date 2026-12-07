// Audit F-016: the files the export reads are local files the editor resolved itself (project folder paths and file:// urls).
// ffmpeg is told to read only local protocols for them, so a media file or playlist that names an http, ftp or tcp address
// inside itself (an .m3u8, an .sdp, a concat list line) cannot make the export reach out to the network or read another protocol.
const LOCAL_ONLY_INPUT_OPTION = '-protocol_whitelist file,pipe,fd,crypto,data';

/** Adds a local file as an input of a fluent-ffmpeg command, readable through local protocols only. */
const addLocalInput = (command, file, extraOptions = []) => command.input(file).inputOptions([LOCAL_ONLY_INPUT_OPTION, ...extraOptions]);

module.exports = { LOCAL_ONLY_INPUT_OPTION, addLocalInput };
