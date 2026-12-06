export function Outage({ message }: { message: string }) {
    return (
        <div className="mx-auto w-full max-w-md px-4 py-16">
            <p className="eyebrow">Connection</p>
            <h1 className="display mt-2 text-[2.5rem] leading-[1.08]">
                Can&apos;t reach your rota.
            </h1>
            <p className="mt-4 text-sm leading-relaxed" role="alert">
                {message}
            </p>
            <div className="sheet-flat mt-6 p-4">
                <p className="label">Check in .env</p>
                <p className="figures mt-2 text-xs leading-relaxed">
                    POCKETBASE_URL
                    <br />
                    POCKETBASE_IDENTITY
                    <br />
                    POCKETBASE_PASSWORD
                </p>
            </div>
        </div>
    );
}
