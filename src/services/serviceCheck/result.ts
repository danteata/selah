/** What one line of the service check found. */
export interface CheckResult {
    /**
     * `problem` won't work as things are; `attention` works, but may not be
     * what the operator wants; `off` is something set up and not in use.
     */
    status: 'ok' | 'attention' | 'problem' | 'off'
    detail: string
    /** The slides concerned, each with its reason. */
    items?: { name: string; why: string }[]
}
