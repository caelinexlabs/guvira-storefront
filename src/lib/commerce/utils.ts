/** Split a name into the script lead-in and the capitals line: "Emerald Heart" / "Wrap Ring". */
export function splitName(name: string) {
  const words = name.split(" ");
  const cut = Math.max(1, Math.ceil(words.length / 2));
  return {
    script: words.slice(0, cut).join(" ").toLowerCase(),
    caps: words.slice(cut).join(" ") || name,
  };
}
