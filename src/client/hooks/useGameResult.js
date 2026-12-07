import { useQuery } from "@tanstack/react-query";
import { getGameResults } from "../../api/services/wordvaultService";

export const useGameResult = (roomId, token) => {
  return useQuery({
    queryKey: ["game-results", roomId],
    queryFn: () => getGameResults(roomId, token),
    enabled: !!roomId && !!token,
    retry: (failureCount, error) => error.status !== 404 && failureCount < 3,
  });
};
