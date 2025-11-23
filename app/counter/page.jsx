"use client";

import { useState } from "/core/client-hooks.js";

export default function Counter() {
    const [n, setN] = useState(0);
    const [str, setStr] = useState("");

    return (
        <div>
            <p>{n}</p>
            <button onClick={() => setN(n + 1)}>+</button>
            <p>{str}</p>
            <input onChange={(e) => { setStr(e.target.value) }}>{str}</input>
        </div>
    );
}
