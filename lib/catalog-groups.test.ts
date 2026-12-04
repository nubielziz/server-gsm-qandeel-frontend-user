import { describe, expect, it } from "vitest";
import { groupByCategory } from "./catalog-groups";

const category = (id: number) => ({ id, slug: `${id}-group`, name: `Group ${id}` });
const row = (id: number, categoryId: number) => ({ id, category: category(categoryId) });

describe("groupByCategory", () => {
  it("starts a new group whenever the category differs from the row before", () => {
    const groups = groupByCategory([row(1, 4), row(2, 4), row(3, 7), row(4, 9), row(5, 9), row(6, 9)]);
    expect(groups.map((group) => [group.category.id, group.rows.map((r) => r.id)])).toEqual([
      [4, [1, 2]],
      [7, [3]],
      [9, [4, 5, 6]],
    ]);
  });

  it("keeps the first row's category as the group's and every row in its order", () => {
    const rows = [row(10, 2), row(11, 2), row(12, 3)];
    const groups = groupByCategory(rows);
    expect(groups[0].category).toEqual({ id: 2, slug: "2-group", name: "Group 2" });
    expect(groups.flatMap((group) => group.rows)).toEqual(rows);
  });

  it("does not merge two runs of one category (the header shows again where the API's order broke the run)", () => {
    const groups = groupByCategory([row(1, 4), row(2, 7), row(3, 4)]);
    expect(groups.map((group) => group.category.id)).toEqual([4, 7, 4]);
  });

  it("is one group for one category, and nothing for no rows", () => {
    expect(groupByCategory([row(1, 5), row(2, 5)])).toHaveLength(1);
    expect(groupByCategory([])).toEqual([]);
  });
});
