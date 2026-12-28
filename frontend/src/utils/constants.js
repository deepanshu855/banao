export const API_BASE_URL = '';
export const AGENT_HOST_TEMPLATE = '/api/agent/__SANDBOX_ID__';
export const PREVIEW_HOST_TEMPLATE = window.banaoPreviewOrigin?.replace('://', '://__SANDBOX_ID__.') || 'http://__SANDBOX_ID__.preview.localhost';

export const TERMINAL_EVENTS = {
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  INPUT: 'terminal-input',
  OUTPUT: 'terminal-output',
  RESIZE: 'terminal-resize'
};
