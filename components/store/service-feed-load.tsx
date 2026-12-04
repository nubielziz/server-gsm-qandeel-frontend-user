"use server";
// The next batch of the services page's feed (decision 022): the browser calls this when the visitor scrolls near the end of the
// cards on show, and gets the next page of the same list as the server draws it (the same cards, the same group headers), which
// the feed then adds under what is shown (service-feed.tsx). It reads what the page itself reads, with the same reader, so a batch
// is exactly the page `?page=N` of the list: the catalog's cached reads and the visitor's currency cookie. It changes nothing
// (no cookie, no cache tag), so the page is not drawn again by a call (Next docs, guides "Server Actions": only its return value
// comes back).
// It is a public endpoint like the page: anyone can POST to it, so its arguments are read as unknown (`readFeedRequest`) and it
// answers only what the public list shows. A call it cannot read, or a page past the end, gets null; the feed then leaves the
// visitor the plain link to the next page.
import type { FeedBatch } from "./service-feed-model";
import { readFeedRequest } from "./service-feed-model";
import { listBatch, loadServiceList } from "./service-list";

/** The batch that is page `page` of the list the query names, or null (a call that is not a list request, or no such page). */
export async function loadServiceBatch(query: unknown, page: unknown): Promise<FeedBatch | null> {
  const request = readFeedRequest(query, page);
  if (!request) return null;
  const data = await loadServiceList(Promise.resolve({ ...request.query, page: String(request.page) }));
  // The list clamps a page past its end to the last one: that is not the batch that was asked for.
  if (data.list.page !== request.page || data.list.rows.length === 0) return null;
  return listBatch(data, false);
}
