export function Outage({ message }: { message: string }) {
    return (
        <div className="mx-auto w-full max-w-md px-4 py-12">
            <h1 className="display text-[2.5rem]">Can&apos;t reach your rota.</h1>
            <p className="mt-4 text-[1.0625rem] leading-relaxed" role="alert">
                {message}
            </p>
            <div className="sheet mt-6 p-4">
                <p className="label">Check in .env</p>
                <p className="figures mt-2 text-[0.8125rem] leading-relaxed">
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
