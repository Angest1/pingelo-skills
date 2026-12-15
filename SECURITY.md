# Security Policy

## Reporting Security Vulnerabilities

We take the security of `pingelo-skills` seriously. If you discover a vulnerability in any skill, rule, template, or script, please report it responsibly.

### Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.x     | :white_check_mark: |

### How to Report

Please do **NOT** open a public issue on GitHub for security vulnerabilities.

Instead, please report security issues via:
1. GitHub Private Vulnerability Reporting (preferred), or
2. Contacting repository maintainers directly.

Please include:
* A detailed description of the vulnerability.
* Steps to reproduce or proof-of-concept scenario.
* Potential impact on projects or agents adopting the affected skill.
* Any suggested mitigation or patch.

We will acknowledge receipt within 48 hours and provide an estimated timeline for a fix.

## Core Security Invariants for pingelo-skills

Because `pingelo-skills` guides autonomous coding agents across various codebases, every guideline in this repository adheres to foundational security principles:

1. **No Secret Commits**: Skills must never instruct or permit committing API keys, tokens, credentials, or production private keys into version control.
2. **Fail-Closed Principle**: Systems must deny access or fail safely when configuration, signatures, or credentials are missing or invalid.
3. **Boundaries & Sanitization**: User inputs and external data must be validated, typed, and bounded at system boundaries.
4. **Least Privilege**: Components, containers, and database connections must operate with the minimum required permissions.
5. **No Execution Without Evidence**: Validation and security audits require verified test runs and log verification rather than assumed success.
