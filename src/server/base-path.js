const normalizeBasePath = (value, name) => {
    const subpath = (value ?? '').trim().replace(/^\/+|\/+$/g, '');
    if (subpath && !/^[\w-]+(?:\/[\w-]+)*$/.test(subpath)) {
        throw new Error(`${name} must be a URL path such as /ouimiit`);
    }
    return subpath ? `/${subpath}/` : '/';
};

module.exports = { normalizeBasePath };
