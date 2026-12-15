name: Skill Proposal
description: Propose a new engineering skill for the library
title: "[SKILL PROPOSAL]: "
labels: ["skill", "proposal"]
body:
  - type: markdown
    attributes:
      value: |
        Use this template to propose a new universal engineering skill for `pingelo-skills`.
  - type: input
    id: skill_name
    attributes:
      label: Skill Name
      description: Use kebab-case (e.g., `contract-testing`, `api-versioning`)
      placeholder: "contract-testing"
    validations:
      required: true
  - type: textarea
    id: skill_purpose
    attributes:
      label: Purpose & Scope
      description: What engineering domain or workflow does this skill cover?
    validations:
      required: true
  - type: textarea
    id: trigger_conditions
    attributes:
      label: When should an agent read this skill?
      description: "Trigger condition (e.g., 'Read when adding or modifying public API contracts between microservices')"
    validations:
      required: true
  - type: textarea
    id: agnosticism_check
    attributes:
      label: Agnosticism Verification
      description: How does this skill remain language/framework/platform agnostic?
    validations:
      required: true
