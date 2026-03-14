#!/bin/bash
# CoreInventory Backend Setup Script
set -e

echo "=========================================="
echo "  CoreInventory Backend Setup"
echo "=========================================="

# Check Python
python3 --version || { echo "Python 3 required"; exit 1; }

# Create and activate virtual environment
echo ""
echo "Creating virtual environment..."
python3 -m venv venv
source venv/bin/activate

# Install dependencies
echo ""
echo "Installing Python dependencies..."
pip install -r requirements.txt

# Run migrations
echo ""
echo "Running database migrations..."
python manage.py makemigrations inventory
python manage.py migrate

# Seed demo data
echo ""
echo "Seeding demo data..."
python manage.py seed_demo

echo ""
echo "=========================================="
echo "  Setup complete!"
echo "  Run: source venv/bin/activate && python manage.py runserver"
echo "=========================================="
