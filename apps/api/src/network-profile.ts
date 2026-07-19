export type VeilNetwork = "surfpool" | "devnet";

function isLoopback(hostname: string): boolean {
  return (
    hostname === "127.0.0.1" || hostname === "localhost" || hostname === "[::1]"
  );
}

function isHttp(url: URL): boolean {
  return url.protocol === "http:" || url.protocol === "https:";
}

function hasNoEmbeddedAuthority(url: URL): boolean {
  return url.username === "" && url.password === "";
}

export function isSupportedNetwork(value: string | undefined): boolean {
  return value === undefined || value === "surfpool" || value === "devnet";
}

export function networkEndpointsMatch(input: {
  readonly network: VeilNetwork;
  readonly solanaRpcUrl: string;
  readonly txlineBaseUrl: string;
  readonly publicRpcUrl?: string;
}): boolean {
  try {
    const rpc = new URL(input.solanaRpcUrl);
    const txline = new URL(input.txlineBaseUrl);
    const publicRpc =
      input.publicRpcUrl === undefined
        ? undefined
        : new URL(input.publicRpcUrl);

    if (input.network === "surfpool") {
      return (
        isHttp(rpc) &&
        isHttp(txline) &&
        isLoopback(rpc.hostname) &&
        isLoopback(txline.hostname) &&
        (publicRpc === undefined ||
          (isHttp(publicRpc) && isLoopback(publicRpc.hostname)))
      );
    }

    return (
      rpc.protocol === "https:" &&
      txline.protocol === "https:" &&
      txline.hostname === "txline-dev.txodds.com" &&
      (txline.port === "" || txline.port === "443") &&
      txline.pathname === "/" &&
      txline.search === "" &&
      txline.hash === "" &&
      hasNoEmbeddedAuthority(txline) &&
      (publicRpc === undefined ||
        (publicRpc.protocol === "https:" &&
          !isLoopback(publicRpc.hostname) &&
          hasNoEmbeddedAuthority(publicRpc)))
    );
  } catch {
    return false;
  }
}
