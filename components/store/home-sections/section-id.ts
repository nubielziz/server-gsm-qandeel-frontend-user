// The id of a section's heading (`home-section-<id>`): the section element is named by it (`aria-labelledby`), so the region
// of a section is found by its title. Stable: it is the staff's section id.

export const sectionHeadingId = (id: number) => `home-section-${id}`;
