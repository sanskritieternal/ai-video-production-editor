import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { resetExportStoreForTests, setExportState } from '../src/workspaces/export-pro/exportStore';
import { updateSession } from '../src/shotdesigner/session';
export const renderApp = (stores: Record<string, any> = {}) => {
  resetExportStoreForTests();
  if (stores.export) setExportState(state => ({ ...state, ...stores.export }));
  updateSession({ view: stores.sceneView || 'plan', playing: false });
  return renderToStaticMarkup(<App />);
};
