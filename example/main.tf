# A site's root configuration, as a consumer writes one: the provider and a
# call to the dashboard module. `bazel build //example` validates it. It has no
# backend and is never applied.

terraform {
  required_providers {
    posthog = {
      source  = "PostHog/posthog"
      version = ">= 1.0"
    }
  }
}

provider "posthog" {
  host       = "https://eu.posthog.com"
  project_id = "1"
}

module "usage" {
  source = "git::https://github.com/benbirt/posthog.git//dashboard"

  name        = "Example usage"
  description = "How example.com is used."
  insights    = jsondecode(file("${path.module}/insights.json"))
}
