'use client';

import { useEffect, useState } from 'react';

import { pushKey, saveReminders, sendTestPush, subscribePush } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import { LEAD_OPTIONS, leadLabel } from '@/lib/notifications';

import { toast } from './Toaster';

type Props = {
    enabled: boolean;
    lead: number;
    /** No heading or outer section: the onboarding finish screen. */ bare?: boolean;
};

function supported(): boolean {
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** iOS only delivers push to the installed app, not a Safari tab. */
function installed(): boolean {
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
}

function keyBytes(key: string): Uint8Array<ArrayBuffer> {
    const base64 = key.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const raw = atob(padded);
    const bytes = new Uint8Array(raw.length);
    for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
    return bytes;
}

/** Register the worker and store this device's subscription. */
async function subscribeDevice(): Promise<void> {
    await navigator.serviceWorker.register('/sw.js');
    /* First registration installs and activates asynchronously; subscribe()
       throws until a worker is active. Give up rather than hang the button. */
    const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<never>((_, reject) =>
            setTimeout(
                () => reject(new Error('The service worker did not start. Reload and try again.')),
                10_000
            )
        ),
    ]);
    const key = await pushKey();
    if (!key) throw new Error('Reminder keys are unavailable. Try again in a moment.');
    const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes(key),
    });
    const { endpoint, keys } = subscription.toJSON();
    if (!endpoint || !keys?.p256dh || !keys.auth) {
        throw new Error('The browser did not return a usable subscription.');
    }
    const state = await subscribePush({ endpoint, p256dh: keys.p256dh, auth: keys.auth });
    if (state.error) throw new Error(state.error);
}

function errorText(error: unknown): string {
    return error instanceof Error && error.message
        ? error.message
        : 'This device could not be subscribed. Try again.';
}

export function NotificationSettings({ enabled: savedEnabled, lead: savedLead, bare }: Props) {
    const [on, setOn] = useState(savedEnabled);
    const [lead, setLead] = useState(savedLead);
    const [permission, setPermission] = useState<NotificationPermission>('default');
    const [canPush, setCanPush] = useState(true);
    const [iosTab, setIosTab] = useState(false);
    const [deviceReady, setDeviceReady] = useState(false);
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState('');

    /* The preference can be on while this device has not allowed or subscribed
       yet; the control reads On only when this device can receive them. */
    const active = on && permission === 'granted' && deviceReady;

    useEffect(() => {
        if (!supported()) {
            setCanPush(false);
            return;
        }
        const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
        setIosTab(ios && !installed());
        setPermission(Notification.permission);
        /* Already allowed on this device: keep its subscription fresh without
           asking for anything. */
        if (Notification.permission === 'granted' && savedEnabled) {
            subscribeDevice()
                .then(() => setDeviceReady(true))
                .catch((error) => setNote(errorText(error)));
        }
    }, [savedEnabled]);

    const status = !canPush
        ? 'This browser cannot show reminders.'
        : !on
          ? 'Off.'
          : permission === 'denied'
            ? 'Blocked by the browser.'
            : active
              ? `On for this device, ${leadLabel(lead)} before each shift.`
              : 'On. Allow notifications once on this device.';

    async function allowDevice(): Promise<void> {
        const allowed =
            Notification.permission === 'granted'
                ? 'granted'
                : await Notification.requestPermission();
        setPermission(allowed);
        if (allowed !== 'granted') {
            throw new Error(
                'Notifications are blocked for Shifty. Allow them in the browser, then try again.'
            );
        }
        await subscribeDevice();
        setDeviceReady(true);
    }

    async function turnOn(): Promise<void> {
        setBusy(true);
        setNote('');
        try {
            await allowDevice();
            const state = await saveReminders(true, lead);
            if (state.error) throw new Error(state.error);
            setOn(true);
            toast('Shift reminders on.', 'success');
        } catch (error) {
            setNote(errorText(error));
        } finally {
            setBusy(false);
        }
    }

    async function sendTest(): Promise<void> {
        setBusy(true);
        setNote('');
        try {
            if (!deviceReady) await allowDevice();
            const state = await sendTestPush();
            if (state.error) throw new Error(state.error);
            toast('Test sent. It should arrive in a moment.', 'success');
        } catch (error) {
            setNote(errorText(error));
        } finally {
            setBusy(false);
        }
    }

    async function turnOff(): Promise<void> {
        setBusy(true);
        setNote('');
        try {
            const state = await saveReminders(false, lead);
            if (state.error) throw new Error(state.error);
            setOn(false);
            toast('Shift reminders off.', 'success');
        } catch (error) {
            setNote(errorText(error));
        } finally {
            setBusy(false);
        }
    }

    async function chooseLead(value: string): Promise<void> {
        const minutes = Number(value);
        setLead(minutes);
        const state = await saveReminders(on, minutes);
        if (state.error) toast(state.error, 'error');
    }

    const panel = (
        <div className={bare ? 'sheet p-4' : 'sheet mt-4 p-4'}>
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-sm font-medium">Shift reminders</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-ink">{status}</p>
                </div>
                <Toggle
                    pressed={active}
                    disabled={busy || !canPush}
                    onPressedChange={(next) => void (next ? turnOn() : turnOff())}
                    aria-label="Shift reminders"
                    className="shrink-0"
                >
                    {active ? 'On' : 'Off'}
                </Toggle>
            </div>

            <div className="mt-4 max-w-xs">
                <Label htmlFor="lead">Remind me</Label>
                <Select value={String(lead)} onValueChange={(value) => void chooseLead(value)}>
                    <SelectTrigger id="lead" size="sm" className="mt-1">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {LEAD_OPTIONS.map((minutes) => (
                            <SelectItem key={minutes} value={String(minutes)}>
                                {leadLabel(minutes)} before
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void sendTest()}
                    disabled={busy || !canPush}
                >
                    Send test notification
                </Button>
                <span className="text-xs text-muted-ink">
                    {deviceReady ? 'Checks this device end to end.' : 'Also allows this device.'}
                </span>
            </div>

            {!canPush || iosTab ? (
                <p className="mt-3 max-w-md text-xs leading-relaxed text-muted-ink">
                    {canPush
                        ? 'On an iPhone, open Shifty from the Home Screen icon, not a Safari tab, or push stays off.'
                        : 'This browser cannot show reminders. On an iPhone, use iOS 16.4+ and open Shifty from the Home Screen.'}
                </p>
            ) : null}
            {note ? (
                <p role="status" className="mt-3 max-w-md text-xs leading-relaxed text-muted-ink">
                    {note}
                </p>
            ) : null}
        </div>
    );

    if (bare) return panel;

    return (
        <section id="notifications" className="mt-12" aria-labelledby="notifications-title">
            <h2 id="notifications-title" className="display text-2xl">
                Notifications
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-ink">
                A reminder before each shift starts. On by default, {leadLabel(150)} ahead.
            </p>
            {panel}
        </section>
    );
}
