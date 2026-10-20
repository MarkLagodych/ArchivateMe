import { useEffect, useRef, useState } from "react";
import "./App.css";

export function App() {
    const [data, setData] = useState<string | null>("Loading...");

    useEffect(() => {
        (async () => {
            fetch("/api/save/test.json", {
                body: JSON.stringify({ test: "123" }),
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
            });

            await new Promise((r) => setTimeout(r, 500));

            const result = await fetch("/api/load/test.json");
            if (result.ok) {
                const text = await result.text();
                setData(text);
            }
        })();
    }, []);

    return <>{data}</>;
}
