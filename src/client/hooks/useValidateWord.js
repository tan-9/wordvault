import { useMutation } from "@tanstack/react-query";
import { validateWord } from "../../api/services/wordvaultService";

export const useValidateWord = () => {
  return useMutation({
    mutationFn: ({ word, roomId, token }) => validateWord(word, roomId, token),
    retry: false,
  });
};
