import { getToken } from './client';

function dispatchBlock(block, onEvent) {
    let event = 'message';
    const dataLines = [];
    block.split('\n').forEach((line) => {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    });
    if (!dataLines.length) return;
    try {
        onEvent(event, JSON.parse(dataLines.join('\n')));
    } catch {
        // Ignore malformed event payloads; the next SSE frame remains usable.
    }
}

export async function consumeSse(url, { signal, onEvent }) {
    const response = await fetch(url, {
        headers: { Authorization: `Bearer ${getToken()}` },
        signal,
    });
    if (!response.ok || !response.body) {
        throw new Error('Không thể mở kết nối realtime.');
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (!signal?.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
        let boundary = buffer.indexOf('\n\n');
        while (boundary >= 0) {
            dispatchBlock(buffer.slice(0, boundary), onEvent);
            buffer = buffer.slice(boundary + 2);
            boundary = buffer.indexOf('\n\n');
        }
    }
}
