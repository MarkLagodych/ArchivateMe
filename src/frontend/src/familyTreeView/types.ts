// Author: Frederik Karl Heck, xheckfr00

import { Edge, Node } from "@xyflow/react";

export const NODE_WIDTH = 188;
export const NODE_HEIGHT = 220;
export const UNION_SIZE = 10;

export type PersonNodeData = {
    label: string;
    birthLabel?: string;
    deathLabel?: string;
    birthDateValue: string;
    deathDateValue: string;
    parentCount: number;
    profilePictureUrl: string;
    onAdd?: (id: string, direction: "above" | "below" | "left" | "right") => void;
    onRemove?: (id: string) => void;
    onRename?: (id: string, name: string) => void;
    onSetDate?: (id: string, field: "birthDate" | "deathDate", value: string) => boolean;
    onUploadProfile?: (id: string, picture: File) => Promise<void>;
    onShowDetail?: (id: string) => void;
    partnerName?: string;
};

export type PersonNode = Node<PersonNodeData, "person">;
export type UnionNode = Node<Record<string, never>, "union">;
export type FamilyNode = PersonNode | UnionNode;

export type FamilyEdgeData = {
    routeY: number;
    childBarLeft: number;
    childBarRight: number;
    drawFamilyBranch: boolean;
};

export type FamilyEdge = Edge<FamilyEdgeData, "family">;

export type LayoutEdge = {
    source: string;
    target: string;
    sourceHandle?: string | null;
    targetHandle?: string | null;
};

export type NodeChangeResult = {
    nodes: FamilyNode[];
    edges?: Edge[];
    removedPeople: boolean;
};
