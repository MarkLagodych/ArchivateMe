// Author: Frederik Karl Heck, xheckfr00

export function formatLifetime(birthDate: string, deathDate: string): string {
    const birthYear = birthDate.slice(0, 4);
    const deathYear = deathDate.slice(0, 4);
    if (birthYear) return `${birthYear} -${deathYear ? ` ${deathYear}` : ""}`;
    return deathYear ? `- ${deathYear}` : "";
}
