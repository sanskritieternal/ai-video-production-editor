'use strict';

const sessionKey = (agent, contextId = 'default') => `${agent}:${contextId || 'default'}`;

const matchingSessionValues = (sessions, agent, contextId) => {
  if (contextId) {
    const connection = sessions.get(sessionKey(agent, contextId));
    return connection ? [connection] : [];
  }
  return Array.from(sessions.entries())
    .filter(([key]) => key.startsWith(`${agent}:`))
    .map(([, connection]) => connection);
};

module.exports = { sessionKey, matchingSessionValues };
