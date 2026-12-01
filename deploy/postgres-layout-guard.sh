#!/bin/sh
set -eu

check_layout() {
    volume_root=$1
    if [ ! -d "$volume_root" ]; then
        printf '%s\n' "PostgreSQL volume root is not a directory; refusing startup." >&2
        return 1
    fi
    if [ -e "$volume_root/PG_VERSION" ] || [ -e "$volume_root/data/PG_VERSION" ]; then
        printf '%s\n' \
            "Legacy PostgreSQL data layout detected. Refusing to initialize or migrate it." \
            "Preserve the existing volume and validate an upgrade or restore into a separate PostgreSQL 19 volume." \
            "See docs/postgres19-volume-layout.md before changing data." >&2
        return 1
    fi
    if [ -e "$volume_root/18/docker/PG_VERSION" ]; then
        printf '%s\n' \
            "Previous PostgreSQL 18 cluster detected. Refusing to initialize or migrate it." \
            "Preserve the existing volume and validate an upgrade or restore into a separate PostgreSQL 19 volume." \
            "See docs/postgres19-volume-layout.md before changing data." >&2
        return 1
    fi
    if [ -f "$volume_root/19/docker/PG_VERSION" ]; then
        version=""
        IFS= read -r version < "$volume_root/19/docker/PG_VERSION" || true
        if [ "$version" != "19" ]; then
            printf '%s\n' "The target directory is not a PostgreSQL 19 cluster; refusing startup." >&2
            return 1
        fi
        return 0
    fi
    for path in "$volume_root"/* "$volume_root"/.[!.]* "$volume_root"/..?*; do
        if [ -e "$path" ] || [ -L "$path" ]; then
            printf '%s\n' "Unrecognized PostgreSQL volume contents; refusing initialization." >&2
            return 1
        fi
    done
    if [ "${TRAVEL_POSTGRES_ALLOW_NEW_CLUSTER:-false}" != "true" ]; then
        printf '%s\n' \
            "No PostgreSQL 19 cluster found. Refusing to silently initialize an empty database." \
            "Locate and preserve existing data first. Only a verified new installation may set TRAVEL_POSTGRES_ALLOW_NEW_CLUSTER=true." >&2
        return 1
    fi
}

if [ "$#" -gt 0 ] && [ "$1" = "--check-layout" ]; then
    if [ "$#" -ne 2 ]; then
        printf '%s\n' "Usage: postgres-layout-guard.sh --check-layout VOLUME_ROOT" >&2
        exit 64
    fi
    check_layout "$2"
    exit 0
fi

check_layout /var/lib/postgresql
exec docker-entrypoint.sh "$@"
