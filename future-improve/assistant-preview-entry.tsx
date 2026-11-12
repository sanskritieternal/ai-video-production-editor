import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AIAssistant from '../src/components/AIAssistant';
export const renderAssistant = () => renderToStaticMarkup(<AIAssistant apiKeyReady={false} tools={[]} toolExecutor={{}} />);
