import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ASSISTANT_ATTACHMENT_ACCEPT,
  attachmentKind,
  clipDocumentText,
  composeMessageWithDocuments,
  formatFileSize,
} from './assistantAttachments.ts';

test('documents and images are both accepted', () => {
  for (const part of ['image/*', '.pdf', '.md', '.txt', '.docx']) assert.ok(ASSISTANT_ATTACHMENT_ACCEPT.split(',').includes(part), part);
});

test('files are sorted into image, text, parsed and unsupported', () => {
  assert.equal(attachmentKind({ name: 'frame.png', type: 'image/png' }), 'image');
  assert.equal(attachmentKind({ name: 'Brief.MD', type: '' }), 'text');
  assert.equal(attachmentKind({ name: 'notes', type: 'text/plain' }), 'text');
  assert.equal(attachmentKind({ name: 'bible.pdf', type: 'application/pdf' }), 'parsed');
  assert.equal(attachmentKind({ name: 'script.docx', type: '' }), 'parsed');
  assert.equal(attachmentKind({ name: 'clip.mp4', type: 'video/mp4' }), 'unsupported');
});

test('a long document is cut and marked', () => {
  assert.deepEqual(clipDocumentText('  hello  ', 10), { text: 'hello', clipped: false });
  assert.deepEqual(clipDocumentText('abcdefghij-more', 10), { text: 'abcdefghij', clipped: true });
});

test('attached documents follow the user text', () => {
  assert.equal(composeMessageWithDocuments('hi'), 'hi');
  assert.equal(composeMessageWithDocuments('hi', []), 'hi');
  const sent = composeMessageWithDocuments('Make shots from this', [
    { name: '1_Brief.md', text: '# Brief' },
    { name: 'long "one".txt', text: 'part', clipped: true },
  ]);
  assert.ok(sent.startsWith('Make shots from this\n\n<attached_file name="1_Brief.md">\n# Brief\n</attached_file>'));
  assert.ok(sent.includes('<attached_file name="long one.txt">\npart\n[The file was longer; only the first part is included.]\n</attached_file>'));
});

test('a message with only a file still asks for something', () => {
  assert.ok(composeMessageWithDocuments('', [{ name: 'a.txt', text: 'x' }]).startsWith('Please read the attached file.'));
});

test('file sizes read naturally', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(20480), '20 KB');
  assert.equal(formatFileSize(3 * 1024 * 1024), '3.0 MB');
});
