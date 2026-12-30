import type { Option } from "./delegations";

export type PreferenceOption = {
    value: string;
    label: string;
    abbreviation?: string;
    alias?: string;
    emoji: string;
    group?: string;
};

export function searchKey(text: string) {
    return text.normalize("NFD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function splitMatch(text: string, key: string) {
    const start = key ? searchKey(text).indexOf(key) : -1;
    if (start === -1) return;

    // Ubica la coincidencia en el texto original para conservar acentos, espacios y guiones.
    const letters = [...text.matchAll(/[\p{L}\p{N}]\p{M}*/gu)];
    const first = letters[start];
    const last = letters[start + key.length - 1];
    if (!first || !last) return;
    const end = last.index + last[0].length;
    return [text.slice(0, first.index), text.slice(first.index, end), text.slice(end)];
}

export function committeeAbbreviation(committee: string) {
    return committee.trim().toLowerCase() === "major" ? "UNMGCY" : committee;
}

export function committeeOption(option: Option): PreferenceOption {
    const abbreviation = committeeAbbreviation(option.committee);
    return {
        value: option.committee,
        label: option.committeeName,
        abbreviation: abbreviation === option.committeeName ? undefined : abbreviation,
        alias: option.committee,
        emoji: option.committeeEmoji
    };
}

export function delegationOptions(options: Option[]): PreferenceOption[] {
    const groups = new Map<string, PreferenceOption[]>();
    for (const option of options) {
        const group = option.type.trim();
        const items = groups.get(group) ?? [];
        items.push({ value: option.id, label: option.name, alias: option.abbreviation, emoji: option.emoji, group });
        groups.set(group, items);
    }
    return [...groups.values()].flat();
}
