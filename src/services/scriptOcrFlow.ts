// Reading a scanned PDF in the app (3.2.123): a PDF that has no text is offered the offline OCR. The person is asked once (it is free and nothing is sent
// out, but it takes time), the three language files are installed on their word, and the pages are read one by one with the progress in the Activity list.
import { confirmAction } from './appDialogs';
import { startTask } from './taskCenter';
import { gigabytes, megabytes } from './localVoice';
import { ScannedPdfError, readScriptFile, type OcrEngine } from './scriptFileImport';
import { fetchLocalOcrStatus, installLocalOcr, isLocalOcrBridgeAvailable, recognizeLocalOcrPage, type LocalOcrStatus } from './localOcr';
import type { ImportedScript } from './scriptImport';

const SECONDS_A_PAGE = 'about 1 to 3 seconds a page on a laptop';

/** An engine for the OCR when its languages are installed (no questions asked); a sentence that says what to do when they are not. */
export const installedOcrEngine = async (): Promise<OcrEngine> => {
  if (!isLocalOcrBridgeAvailable()) throw new Error('The offline OCR runs in the desktop app.');
  const status = await fetchLocalOcrStatus();
  if (!status?.installed) throw new Error('The offline OCR is not installed yet. Import this PDF once with the Import button of ScriptFlow or the Voice page: the app offers to install it (three small language files, free).');
  return { readPage: recognizeLocalOcrPage };
};

const askQuestion = (name: string, pages: number, status: LocalOcrStatus): string => {
  const read = `"${name}" has no text: its ${pages} page${pages === 1 ? '' : 's'} ${pages === 1 ? 'is a picture' : 'are pictures'} (a scan). Read ${pages === 1 ? 'it' : 'them'} with OCR on this computer? It is free and nothing is sent out; English, Hindi and Gujarati are read together, ${SECONDS_A_PAGE}.`;
  if (status.installed) return read;
  const room = status.freeBytes !== null && status.freeBytes < status.pack.needBytes ? ` The models folder has only ${gigabytes(status.freeBytes)} free; change it on the Voice page first if that is too little.` : '';
  return `${read} It first needs three language files (${megabytes(status.pack.bytes)}, from github.com/tesseract-ocr/tessdata_fast, checked against pinned SHA-256s, Apache-2.0), which are downloaded now into ${status.modelsDir}.${room}`;
};

/** Installs the languages with the progress in the Activity list; false when it did not finish. */
const installWithProgress = async (status: LocalOcrStatus): Promise<boolean> => {
  const task = startTask({ label: 'Installing the offline OCR languages', kind: 'other', provider: 'local', message: 'Downloading…', cancel: () => { void window.electron?.localOcr?.cancelInstall(); }, cancelMessage: 'The install was canceled.' });
  const unsubscribe = window.electron?.localVoice?.onProgress((value) => {
    if (value.modelId !== status.pack.id) return;
    if (value.phase === 'download' && value.total) task.update({ progress: Math.min(0.95, (value.received || 0) / value.total), message: `Downloading ${megabytes(value.received || 0)} of ${megabytes(value.total)}` });
    else if (value.phase === 'verify') task.update({ message: 'Checking the files against their checksums…' });
    else if (value.phase === 'unpack') task.update({ message: 'Putting the files in place…' });
  });
  try {
    const result = await installLocalOcr();
    if (result.ok) { task.complete('The OCR languages are installed.'); return true; }
    if (result.canceled) task.fail('The install was canceled.'); else task.fail(result.error || 'The install failed.');
    return false;
  } catch (error) {
    task.fail(error);
    return false;
  } finally {
    unsubscribe?.();
  }
};

/**
 * Reads a script file. A PDF that turns out to be a scan is offered OCR: asked once, the languages installed on the person's word, then the pages read with progress.
 * Where there is no desktop app, or the person says no, the sentence that says the PDF is a scan is the answer.
 */
export const readScriptFileOffering = async (file: File): Promise<ImportedScript> => {
  try {
    return await readScriptFile(file);
  } catch (error) {
    if (!(error instanceof ScannedPdfError) || !isLocalOcrBridgeAvailable()) throw error;
    const status = await fetchLocalOcrStatus().catch(() => null);
    if (!status) throw error;
    if (!(await confirmAction(askQuestion(file.name, error.pages, status), { title: 'Read the scan with OCR?', confirmLabel: status.installed ? 'Read it' : 'Install and read' }))) throw error;
    if (!status.installed && !(await installWithProgress(status))) throw new Error('The OCR languages were not installed, so the scan was not read.');
    let stopped = false;
    const task = startTask({ label: `Reading scanned pages (OCR): ${file.name}`, kind: 'other', provider: 'local', message: 'Reading page 1…', cancel: () => { stopped = true; }, cancelMessage: 'Reading the scan was stopped.' });
    try {
      const script = await readScriptFile(file, {
        ocr: {
          readPage: recognizeLocalOcrPage,
          onProgress: (done, total) => task.update({ progress: done / total, message: `Read ${done} of ${total} pages` }),
          stopped: () => stopped,
        },
      });
      task.complete(`${script.words.toLocaleString('en-US')} words read from the scan.`);
      return script;
    } catch (failure) {
      task.fail(failure);
      throw failure;
    }
  }
};
