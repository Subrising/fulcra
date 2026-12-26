// Browser stand-in for "@getpaseo/plugin/client".
export const defineRpc = (definition) => definition;
export const useRpc = (contract) => (input) => window.__forYou.call(contract.name, input);
export const useTheme = () => null;
export const useHosts = () => [];
export const useAgent = () => null;
export const usePaseo = () => ({});
export const getPaseoClient = () => {
  throw new Error("No host in a browser page");
};
export const invokeHostRpc = getPaseoClient;
export const useObservedAgents = () => ({
  entries: [],
  total: 0,
  truncated: 0,
  source: "native-cache",
});
export const openExternalUrl = async (url) => {
  window.open(url, "_blank", "noopener");
};
