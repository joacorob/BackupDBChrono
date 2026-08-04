const dbsUrls = process.env.DBS;

export const databases = dbsUrls.split(",").map((entry) => {
  const [url, alias] = entry.split("#");
  const type = url.split(":")[0];

  // sqlite is a file on disk, not a network URL. Two shapes are supported:
  //   sqlite:/local/path/app.db                    -> local file on this server
  //   sqlite:user@host:/remote/path/app.db         -> remote file, pulled over SSH
  if (type === "sqlite") {
    const rest = url.slice("sqlite:".length);
    const remoteMatch = rest.match(/^([^@/]+@[^:/]+):(.+)$/);
    const remote = remoteMatch ? remoteMatch[1] : null;
    const path = remoteMatch ? remoteMatch[2] : rest;
    const name = alias || path.split("/").pop();
    return { name, type, path, remote };
  }

  const name = alias || url.split("/").pop().split("?")[0];
  return { name, url, type };
});
