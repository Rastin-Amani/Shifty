'use client';

import { useEffect, useState } from 'react';

export type Tone = 'info' | 'success' | 'warning' | 'error';

type Message = { id: number; text: string; tone: Tone };

/* A module queue is the whole toast system. Toasts are rare here (a save, a
   copied link), so a three-item stack plus a timeout beats a toast library on
   every route. */
let nextId = 0;
let queue: Message[] = [];
let publish: ((messages: Message[]) => void) | null = null;

function emit(): void {
    publish?.(queue);
}

export function toast(text: string, tone: Tone = 'info'): void {
    const message = { id: (nextId += 1), text, tone };
    queue = [...queue, message].slice(-3);
    emit();
    window.setTimeout(() => {
        queue = queue.filter((item) => item.id !== message.id);
        emit();
    }, 4000);
}

export function Toaster() {
    const [messages, setMessages] = useState<Message[]>(queue);

    useEffect(() => {
        publish = setMessages;
        setMessages(queue);
        return () => {
            publish = null;
        };
    }, []);

    if (messages.length === 0) return null;

    return (
        <div className="toaster" role="status" aria-live="polite">
            {messages.map((message) => (
                <p key={message.id} className="toast" data-tone={message.tone}>
                    {message.text}
                </p>
            ))}
        </div>
    );
}
