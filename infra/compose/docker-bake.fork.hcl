# Fork only: builds the stock app image and the agent-CLI layer on top of it in one buildx run,
# for one or both architectures. Run from the repository root; see FORK-NOTES.md.
#   PLATFORMS=linux/arm64 TAG=v0.1.0-omp.1 docker buildx bake -f infra/compose/docker-bake.fork.hcl --load

variable "TAG" {
  default = "v0.1.0-omp.1"
}

variable "IMAGE" {
  default = "rakazo-fork/app"
}

variable "PLATFORMS" {
  default = "linux/amd64,linux/arm64"
}

variable "GIT_SHA" {
  default = ""
}

group "default" {
  targets = ["app"]
}

# The unchanged upstream image, only ever used as the base below.
target "app-base" {
  context    = "."
  dockerfile = "infra/compose/Dockerfile"
  platforms  = split(",", PLATFORMS)
  args = {
    GIT_SHA = GIT_SHA
  }
}

target "app" {
  context    = "."
  dockerfile = "infra/compose/Dockerfile.agent-clis"
  contexts = {
    app = "target:app-base"
  }
  platforms = split(",", PLATFORMS)
  tags      = ["${IMAGE}:${TAG}"]
}
