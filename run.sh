#!/bin/bash

# Exit on error
set -e

# Project root directory
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

# Ensure venv exists
if [ ! -d "venv" ]; then
    echo "Creating python virtual environment..."
    python3 -m venv venv
    echo "Installing requirements..."
    ./venv/bin/pip install -r requirements.txt
fi

echo "======================================================"
echo " Starting BigQuery Release Notes Tracker on http://127.0.0.1:5000"
echo "======================================================"

# Run the Flask app
./venv/bin/python3 app.py
