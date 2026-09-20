import { useState } from "react";
import "./App.css";

export function App() {
    const [count, setCount] = useState(0);

    return (
        <>
            <p>Count: {count}</p>

            <button type="button" onClick={() => setCount(count + 1)}>
                Increment
            </button>
        </>
    );
}
