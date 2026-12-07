import { useQuery } from "@tanstack/react-query";
import { validateWord } from "../../api/services/wordvaultService";

export const useValidateWord = (word, player, roomId, token) => {
  return useQuery({
    queryKey: ["validateWord", word, player, roomId],
    queryFn: () => validateWord(word, roomId, token),
    enabled: !!word && !!token && !!roomId,
    retry: false,
  });
};
