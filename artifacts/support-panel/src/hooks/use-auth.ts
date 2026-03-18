import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetMe, useLogin, useLogout } from "@workspace/api-client-react";

export function useAuth() {
  const queryClient = useQueryClient();
  const token = localStorage.getItem("token");

  // Only run getMe if we have a token
  const { data: user, isLoading } = useGetMe({
    query: {
      enabled: !!token,
      retry: false,
      staleTime: Infinity,
    },
  });

  const login = useLogin({
    mutation: {
      onSuccess: (data) => {
        localStorage.setItem("token", data.token);
        // Force refetch of user data
        queryClient.invalidateQueries({ queryKey: ["/api/me"] });
      },
    },
  });

  const logout = useLogout({
    mutation: {
      onSuccess: () => {
        localStorage.removeItem("token");
        queryClient.setQueryData(["/api/me"], null);
        queryClient.clear();
      },
      onError: () => {
        // Even if API call fails, clear local state
        localStorage.removeItem("token");
        queryClient.setQueryData(["/api/me"], null);
        queryClient.clear();
      }
    },
  });

  useEffect(() => {
    const handleUnauthorized = () => {
      queryClient.setQueryData(["/api/me"], null);
    };
    window.addEventListener("auth-unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth-unauthorized", handleUnauthorized);
  }, [queryClient]);

  return {
    user: token ? user : null,
    isLoading: token ? isLoading : false,
    login: login.mutateAsync,
    isLoggingIn: login.isPending,
    logout: logout.mutateAsync,
  };
}
