const installIpcSenderGuard = (ipcMain, getTrustedWebContents) => {
  const trusted = (event) => {
    const contents = getTrustedWebContents();
    return Boolean(contents && !contents.isDestroyed() && event.sender === contents && event.senderFrame === contents.mainFrame);
  };
  const originalHandle = ipcMain.handle.bind(ipcMain);
  const originalOn = ipcMain.on.bind(ipcMain);
  ipcMain.handle = (channel, handler) => originalHandle(channel, (event, ...args) => {
    if (!trusted(event)) throw new Error('IPC request is not from the Studio main frame.');
    return handler(event, ...args);
  });
  ipcMain.on = (channel, handler) => originalOn(channel, (event, ...args) => {
    if (trusted(event)) handler(event, ...args);
  });
};

module.exports = { installIpcSenderGuard };
