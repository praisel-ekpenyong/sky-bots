/**
 * The Oh My Pi coding agent CLI (`omp`) on the server's own host, signed in by the operator. Kept
 * apart from the descriptor so the deployment model can name it without loading anything else.
 */
export const OMP_CLI_PROVIDER_ID = "omp-cli";

/** What the deployment's host credentials are, for the existing "Uses this server's own …" line. */
export const OMP_CLI_CREDENTIAL_SOURCE = "CLI";
