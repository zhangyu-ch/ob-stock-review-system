.PHONY: help service-test service-run plugin-build plugin-test plugin-package test demo demo-validate install-plugin

help:
	@echo "service-test   Run Python service tests"
	@echo "service-run    Start local API on 127.0.0.1:8765"
	@echo "plugin-build   Build Obsidian main.js"
	@echo "plugin-test    Run self-contained plugin validation tests"
	@echo "plugin-package Build installable plugin directory"
	@echo "test           Run all available tests"
	@echo "demo           Rebuild example-vault"
	@echo "demo-validate  Validate 0-交易复盘 isolation in example-vault"
	@echo "install-plugin VAULT=/path/to/vault install plugin"

service-test:
	cd services/stock-review-service && PYTHONPATH=src pytest -q

service-run:
	cd services/stock-review-service && PYTHONPATH=src python -m stock_review_service.cli serve

plugin-build:
	node apps/obsidian-plugin/scripts/build.mjs

plugin-test:
	node apps/obsidian-plugin/scripts/test.mjs

plugin-package: plugin-build
	node apps/obsidian-plugin/scripts/package.mjs

test: plugin-test service-test

# This target uses the packages already available in the current Python environment.
demo:
	PYTHONPATH=services/stock-review-service/src python scripts/create_demo.py

demo-validate: demo
	PYTHONPATH=services/stock-review-service/src python scripts/validate_example_vault.py

install-plugin: plugin-package
	@test -n "$(VAULT)" || (echo "Usage: make install-plugin VAULT=/path/to/vault" && exit 2)
	bash scripts/install-plugin.sh "$(VAULT)"
