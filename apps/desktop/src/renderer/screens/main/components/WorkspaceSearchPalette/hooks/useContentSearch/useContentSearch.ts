import { useMaybeWorkspaceClient } from "@superset/workspace-client";
import { useQuery } from "@tanstack/react-query";

const SEARCH_LIMIT = 50;

export function useContentSearch(
	workspaceId: string | undefined,
	query: string,
) {
	const trimmedQuery = query.trim();
	const workspaceClient = useMaybeWorkspaceClient();

	const { data, isFetching } = useQuery({
		queryKey: ["workspace-content-search", workspaceId ?? "", trimmedQuery],
		queryFn: () => {
			if (!workspaceClient) throw new Error("workspace client unavailable");
			return workspaceClient.trpcClient.filesystem.searchContent.query({
				workspaceId: workspaceId ?? "",
				query: trimmedQuery,
				limit: SEARCH_LIMIT,
			});
		},
		enabled:
			workspaceClient !== null &&
			Boolean(workspaceId) &&
			trimmedQuery.length > 0,
		placeholderData: (previous) => previous ?? { matches: [] },
	});

	return { matches: data?.matches ?? [], isFetching };
}
