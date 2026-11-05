
(function () {

    const FORM = {
        machine_no: "machine_no",
        service_no: "service_no",
        customer: "customer",
        location: "location",
        parameters: "parameters"
    };

    const SERVICE_DOCTYPE = "Service";

    const SERVICE = {
        machine_no: "machine_no",
        customer: "customer",
        location: "location"
    };

    const PARAM_FIELD = "parameter";

    const business_properties = [
        "Machines - Local",
        "Machines - Export"
    ];

    const parameter_list = [
        "Rate the service engineers understanding of problems and problem solving.",
        "Rate the responsiveness of the Precihole support team.",
        "The support team recognised the issue and was able to take neccessary action."
    ];

    let initialized = false;
    let request_id = 0;
    let loaded_machine = null;
    let loaded_service = null;
    let loading = false;
    let last_machine = null;

    // =====================================================
    // INITIALIZE WEB FORM
    // =====================================================

    function initialize() {

        if (initialized) return;

        if (
            !window.frappe ||
            !frappe.web_form ||
            typeof frappe.web_form.get_field !== "function"
        ) {
            return;
        }

        const web_form = frappe.web_form;

        const machine_field =
            web_form.get_field(FORM.machine_no);

        if (!machine_field) return;

        initialized = true;

        // =================================================
        // MACHINE NO FILTER
        // =================================================

        machine_field.get_query = function () {

            return {
                filters: [
                    ["Project", "status", "=", "Open"],
                    [
                        "Project",
                        "business_property",
                        "in",
                        business_properties
                    ]
                ]
            };
        };

        // =================================================
        // SET FIELD VALUE
        // =================================================

        async function set_field(fieldname, value) {

            const next = value || "";

            if (
                (web_form.get_value(fieldname) || "") === next
            ) {
                return;
            }

            await Promise.resolve(
                web_form.set_value(fieldname, next)
            );
        }

        // =================================================
        // GET PARAMETERS FIELD
        // =================================================

        function get_parameters_field() {

            return web_form.get_field(
                FORM.parameters
            );
        }

        // =================================================
        // GET PARAMETER ROWS
        // =================================================

        function get_parameter_rows() {

            const field = get_parameters_field();

            const doc_rows =
                web_form.doc[FORM.parameters];

            if (Array.isArray(doc_rows)) {
                return doc_rows;
            }

            if (field && field.grid) {
                return field.grid.df.data || [];
            }

            return [];
        }

        // =================================================
        // SET PARAMETERS
        // =================================================

        function set_parameters(list) {

            const field = get_parameters_field();

            if (!field || !field.df) {
                return false;
            }

            const child_doctype =
                field.df.options;

            if (!child_doctype || !field.grid) {
                return false;
            }

            const parent_doctype =
                web_form.doctype ||
                web_form.doc.doctype;

            const parent_name =
                web_form.doc.name || "";

            const rows = list.map(function (
                parameter,
                index
            ) {

                const row = {

                    doctype: child_doctype,

                    name:
                        "new-" +
                        Date.now() +
                        "-" +
                        index,

                    __islocal: 1,

                    parent: parent_name,

                    parenttype: parent_doctype,

                    parentfield: FORM.parameters,

                    idx: index + 1

                };

                row[PARAM_FIELD] = parameter;

                return row;

            });

            web_form.doc[FORM.parameters] = rows;

            field.df.data = rows;

            field.grid.df.data = rows;

            field.grid.refresh();

            return true;
        }

        // =================================================
        // CLEAR SERVICE DETAILS
        // =================================================

        async function clear_details() {

            loaded_machine = null;
            loaded_service = null;

            await set_field(
                FORM.service_no,
                ""
            );

            await set_field(
                FORM.customer,
                ""
            );

            await set_field(
                FORM.location,
                ""
            );

            set_parameters([]);
        }

        // =================================================
        // FETCH SERVICE DETAILS
        // =================================================

        async function load_service(machine_no) {

            const current_request = ++request_id;

            loading = true;

            try {

                await clear_details();

                if (
                    current_request !== request_id
                ) {
                    return;
                }

                if (!machine_no) {
                    return;
                }

                const filters = {};

                filters[SERVICE.machine_no] =
                    machine_no;

                const response = await frappe.call({

                    method: "frappe.client.get_list",

                    args: {

                        doctype: SERVICE_DOCTYPE,

                        filters: filters,

                        fields: [
                            "name",
                            SERVICE.customer,
                            SERVICE.location
                        ],

                        order_by: "creation desc",

                        limit_page_length: 1

                    }

                });

                if (
                    current_request !== request_id ||
                    web_form.get_value(FORM.machine_no) !==
                    machine_no
                ) {
                    return;
                }

                const services =
                    response.message || [];

                if (!services.length) {

                    frappe.msgprint({
                        title: "Service Not Found",
                        message:
                            "No Service record found for Machine No: " +
                            frappe.utils.escape_html(machine_no),
                        indicator: "orange"
                    });

                    return;
                }

                const service = services[0];

                // =========================================
                // AUTO FILL SERVICE DETAILS
                // =========================================

                const details = [
                    [
                        FORM.service_no,
                        service.name
                    ],
                    [
                        FORM.customer,
                        service[SERVICE.customer]
                    ],
                    [
                        FORM.location,
                        service[SERVICE.location]
                    ]
                ];

                for (const item of details) {

                    if (
                        current_request !== request_id
                    ) {
                        return;
                    }

                    await set_field(
                        item[0],
                        item[1]
                    );
                }

                if (
                    current_request !== request_id ||
                    web_form.get_value(FORM.machine_no) !==
                    machine_no
                ) {
                    return;
                }

                // =========================================
                // POPULATE PARAMETERS
                // =========================================

                const populated =
                    set_parameters(parameter_list);

                if (!populated) {

                    frappe.msgprint({
                        title: "Parameters Missing",
                        message:
                            "Unable to populate Parameters. Please check the Web Form child table configuration.",
                        indicator: "red"
                    });

                    return;
                }

                loaded_machine = machine_no;
                loaded_service = service.name;

            } catch (error) {

                if (
                    current_request !== request_id
                ) {
                    return;
                }

                frappe.msgprint({
                    title: "Service Fetch Failed",
                    message:
                        "Unable to fetch Service details. Please verify the Service record and read permissions.",
                    indicator: "red"
                });

            } finally {

                if (
                    current_request === request_id
                ) {
                    loading = false;
                }

            }
        }

        // =================================================
        // MACHINE NO CHANGE HANDLER
        // =================================================

        function handle_machine_change(value) {

            const machine_no = value || "";

            if (
                machine_no === last_machine
            ) {
                return;
            }

            last_machine = machine_no;

            load_service(machine_no);
        }

        // =================================================
        // WEB FORM FIELD EVENT
        // =================================================

        web_form.on(
            FORM.machine_no,
            function (field, value) {

                handle_machine_change(value);

            }
        );

        // =================================================
        // FALLBACK LINK FIELD EVENT
        // =================================================

        if (
            machine_field.$input &&
            typeof machine_field.$input.on ===
            "function"
        ) {

            machine_field.$input.on(
                "awesomplete-selectcomplete change blur",
                function () {

                    setTimeout(function () {

                        handle_machine_change(
                            web_form.get_value(
                                FORM.machine_no
                            )
                        );

                    }, 100);

                }
            );
        }

        // =================================================
        // VALIDATE BEFORE SAVE
        // =================================================

        web_form.validate = function () {

            const machine_no =
                web_form.get_value(
                    FORM.machine_no
                );

            if (!machine_no) {

                frappe.msgprint(
                    "Please select Machine No."
                );

                return false;
            }

            if (loading) {

                frappe.msgprint(
                    "Service details are loading. Please try again."
                );

                return false;
            }

            const service_no =
                web_form.get_value(
                    FORM.service_no
                );

            if (
                !service_no ||
                loaded_machine !== machine_no ||
                loaded_service !== service_no
            ) {

                frappe.msgprint(
                    "No valid Service record loaded for the selected Machine No."
                );

                return false;
            }

            const parameter_field =
                get_parameters_field();

            if (
                !parameter_field ||
                !parameter_field.grid
            ) {

                frappe.msgprint(
                    "Parameters child table is not available."
                );

                return false;
            }

            const parameters =
                get_parameter_rows();

            if (
                parameters.length !==
                parameter_list.length
            ) {

                frappe.msgprint(
                    "All three Parameters must be populated before saving."
                );

                return false;
            }

            for (
                let i = 0;
                i < parameter_list.length;
                i++
            ) {

                if (
                    !parameters[i] ||
                    parameters[i][PARAM_FIELD] !==
                    parameter_list[i]
                ) {

                    frappe.msgprint(
                        "Parameter " +
                        (i + 1) +
                        " is missing or incorrect."
                    );

                    return false;
                }
            }

            // Synchronize child table
            web_form.doc[FORM.parameters] =
                parameters;

            parameter_field.df.data =
                parameters;

            parameter_field.grid.df.data =
                parameters;

            return true;
        };

        // =================================================
        // LOAD EXISTING MACHINE
        // =================================================

        const initial_machine =
            web_form.get_value(
                FORM.machine_no
            );

        if (initial_machine) {

            handle_machine_change(
                initial_machine
            );
        }

    }

    // =====================================================
    // WAIT FOR WEB FORM INITIALIZATION
    // =====================================================

    const timer = setInterval(function () {

        initialize();

        if (initialized) {
            clearInterval(timer);
        }

    }, 200);

    setTimeout(function () {
        clearInterval(timer);
    }, 15000);

})();
