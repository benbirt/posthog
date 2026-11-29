# A PostHog dashboard and its insights, laid out on the dashboard's grid.
#
#   module "usage" {
#     source = "git::https://github.com/benbirt/posthog.git//dashboard"
#
#     name        = "Example usage"
#     description = "How example.com is used."
#     insights    = jsondecode(file("${path.module}/insights.json"))
#   }
#
# The caller configures the posthog provider (host, project and API key) and
# owns the state: this module holds nothing about any one dashboard.

terraform {
  required_providers {
    posthog = {
      source  = "PostHog/posthog"
      version = ">= 1.0"
    }
  }
}

variable "name" {
  description = "The dashboard's name in PostHog."
  type        = string
}

variable "description" {
  description = "The dashboard's description in PostHog."
  type        = string
}

variable "insights" {
  description = <<-EOT
    The dashboard's insights, keyed by each insight's resource key: renaming a
    key replaces its insight. Each has a name, a description, a tile
    ({ x, y, w, h } on PostHog's 12-column grid) and a query, as written by the
    `posthog_insights` macro in `defs.bzl`.
  EOT
  # Not an object type: queries differ in shape from one insight to the next.
  type = any
}

resource "posthog_dashboard" "this" {
  name        = var.name
  description = var.description
}

resource "posthog_insight" "this" {
  for_each = var.insights

  name          = each.value.name
  description   = each.value.description
  query_json    = jsonencode(each.value.query)
  dashboard_ids = [posthog_dashboard.this.id]
}

resource "posthog_dashboard_layout" "this" {
  dashboard_id = posthog_dashboard.this.id

  # Each tile carries its own position, so the order here does not matter.
  tiles = [for key, insight in var.insights : {
    insight_id       = posthog_insight.this[key].id
    layouts_json     = jsonencode({ sm = insight.tile })
    show_description = true
  }]
}
