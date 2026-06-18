#!/bin/bash
set -e

# WARNING: This script is destructive to your local workspace.
# It will forcefully overwrite your working directory and uncommitted changes.
# Run this in a clean, dedicated repository clone.

# Fetch the latest branches from the remote
git fetch origin --prune

# Get a list of all remote branches
branches=$(git branch -r | grep 'origin/' | grep -v 'HEAD')

# file to store results
output_file="secrets_scan_results.txt"

# clear the file if it exists
> "$output_file"

# Determine the default branch
default_branch=$(git symbolic-ref refs/remotes/origin/HEAD | sed 's@^refs/remotes/origin/@@')

# Loop through each branch
for branch in $branches; do
  # Get the local branch name
  local_branch=$(echo "$branch" | sed 's/origin\///')

  echo "====================================================" >> "$output_file"
  echo "Scanning branch: $local_branch" >> "$output_file"
  echo "====================================================" >> "$output_file"

  # Checkout the branch and clean the workspace
  git checkout -f "$local_branch"
  git reset --hard "origin/$local_branch"
  git clean -fdx

  # Run detect-secrets
  detect-secrets scan . >> "$output_file" 2>&1
done

echo "Secret scanning complete. Results are in $output_file"

# Checkout the default branch back
if [ -n "$default_branch" ]; then
  git checkout "$default_branch"
else
  echo "Could not determine default branch. Staying on the last scanned branch."
fi
