'use client';

import { deleteRotation, rotateFeedToken } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { Confirm } from './Confirm';
import { toast } from './Toaster';

function copyFallback(value: string): boolean {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
        ok = document.execCommand('copy');
    } catch {
        ok = false;
    }
    area.remove();
    return ok;
}

async function copy(value: string): Promise<void> {
    try {
        await navigator.clipboard.writeText(value);
        toast('Calendar link copied.', 'success');
        return;
    } catch {
        if (copyFallback(value)) toast('Calendar link copied.', 'success');
        else toast('Copy failed. Press and hold the link to copy it.', 'error');
    }
}

export function FeedCard({ feedUrl, webcalUrl }: { feedUrl: string; webcalUrl: string }) {
    const download = `${feedUrl}${feedUrl.includes('?') ? '&' : '?'}download=1`;

    return (
        <section id="calendar" className="mt-12" aria-labelledby="calendar-title">
            <h2 id="calendar-title" className="display text-2xl">
                Calendar <span className="hl">link</span>
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-ink">
                Subscribe once. The feed follows every change and every saved day.
            </p>

            <div className="sheet mt-4 p-4">
                <div>
                    <Label htmlFor="feed-url">Feed URL</Label>
                    <Input
                        id="feed-url"
                        className="field-sm mt-1 font-mono text-xs"
                        value={feedUrl}
                        readOnly
                        onFocus={(event) => event.currentTarget.select()}
                    />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => copy(feedUrl)}>
                        Copy link
                    </Button>
                    <Button asChild size="sm" variant="ghost">
                        <a href={download}>Download .ics</a>
                    </Button>
                </div>
                <p className="mt-4 text-xs leading-relaxed text-muted-ink">
                    iPhone: tap the webcal link below. Google Calendar: Other calendars, +, From
                    URL, paste the feed. Outlook: Add calendar, Subscribe from web.
                </p>
                <a className="link mt-2 block font-mono text-xs break-all" href={webcalUrl}>
                    {webcalUrl}
                </a>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
                <Confirm
                    trigger="Replace the link"
                    title="Replace the link?"
                    body="Every calendar already subscribed stops updating until it is given the new link. This cannot be undone."
                    confirmLabel="Replace the link"
                    action={rotateFeedToken}
                />
                <span className="text-xs text-muted-ink">Old subscribers go quiet.</span>
            </div>
        </section>
    );
}

export function DeleteCard() {
    return (
        <section className="mt-12 border-t border-rule-2 pt-8" aria-labelledby="delete-title">
            <h2 id="delete-title" className="display text-2xl">
                Delete the rota
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-ink">
                Removes the loop, every saved day and the calendar link.
            </p>
            <div className="mt-4">
                <Confirm
                    trigger="Delete everything"
                    title="Delete everything?"
                    body="The loop, every saved day and the calendar link are removed. Calendar apps stop receiving updates."
                    confirmLabel="Yes, delete it all"
                    action={deleteRotation}
                    danger
                />
            </div>
        </section>
    );
}
