// Mark Lagodych, xlagodm00

import { Person } from "./model/familyTree.ts";

import { useState } from "react";

export function FamilyMemberPanel(props: { person: Person; onClose: () => void }) {
    const [description, setDescription] = useState(props.person.description);

    const onSetDescription = (value: string) => {
        props.person.description = value;
        setDescription(value);
    };

    return (
        <div className="w-full h-full flex flex-col p-2 bg-blue-100">
            <span className="w-full flex flex-row justify-between items-center">
                <button
                    type="button"
                    className="m-1 p-1 w-8 h-8 bg-white hover:bg-gray-200 active:bg-gray-400 rounded-full"
                    onClick={props.onClose}
                >
                    ❌
                </button>

                <h2 className="text-4xl font-bold">{props.person.name}</h2>
            </span>

            <textarea
                className="bg-white resize-y rounded-md p-2 min-h-10"
                value={description}
                placeholder="Person description..."
                onChange={(e) => onSetDescription(e.target.value)}
                aria-multiline
            />
        </div>
    );
}
