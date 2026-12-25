import { fetchEventSource } from '@microsoft/fetch-event-source';
import { API_BASE_URL } from '../utils/constants';

// Completion requires the server's explicit done event.
export async function invokeAI(message, projectId, onStep, abortController, options = {}) {
  if (!projectId) throw new Error("sandboxId is missing");
  let isDone = false;

  await fetchEventSource(`${API_BASE_URL}/api/ai/invoke`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ message, projectID: projectId, ...options }),
    signal: abortController.signal,
    openWhenHidden: true,
    async onopen(response) {
      if (response.ok && response.headers.get('content-type')?.includes('text/event-stream')) {
        return; // everything's good
      }
      throw new Error('AI request failed.');
    },
    onmessage(msg) {
      if (msg.event === 'done') {
        isDone = true;
        abortController.abort();
        return;
      }
      if (msg.event === 'failure') throw new Error('AI request failed.');
      
      const text = msg.data;
      if (!text) return;
      
      let type = 'generic';
      let content = text;
      
      if (text.startsWith('Files listed successfully.')) {
        type = 'listed';
      } else if (text.startsWith('Reading files in project directory...')) {
        type = 'reading';
      } else if (text.startsWith('Files read successfully.')) {
        type = 'read_success';
      } else if (text.startsWith('Updating files...')) {
        type = 'updating';
      } else if (text.startsWith('Files updated successfully.')) {
        type = 'update_success';
      }
      
      onStep({ type, message: content });
    },
    onclose() {
      if (!isDone) throw new Error('AI response interrupted.');
    },
    onerror(err) {
      throw err; // throw to stop retrying
    }
  });
  return isDone;
}
