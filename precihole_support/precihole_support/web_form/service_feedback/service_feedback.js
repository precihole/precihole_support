

frappe.ready(function () {

    if (!frappe.web_form) return;

    const wf = frappe.web_form;

    const BUSINESS_PROPERTIES = [
        "Machines - Local",
        "Machines - Export"
    ];

    const PARAMETER_LIST = [
        "Rate the service engineers understanding of problems and problem solving.",
        "Rate the responsiveness of the Precihole support team.",
        "The support team recognised the issue and was able to take neccessary action."
    ];

    let initialized = false;
    let is_loading = false;
    let request_id = 0;
    let loaded_machine = "";
    let loaded_service = "";

    // =====================================================
    // GET PARAMETERS FIELD
    // =====================================================

    function get_parameters_field() {
        return wf.get_field("parameters");
    }

    // =====================================================
    // SET FIELD VALUE
    // =====================================================

    async function set_field(fieldname, value) {

        const new_value = value ?? "";

        if (wf.get_value(fieldname) !== new_value) {
            await Promise.resolve(
                wf.set_value(fieldname, new_value)
            );
        }
    }

    // =====================================================
    // GET CHILD TABLE ROWS
    // =====================================================

    function get_parameter_rows() {

        const field = get_parameters_field();

        if (field && field.grid) {

            if (Array.isArray(field.grid.df.data)) {
                return field.grid.df.data;
            }
        }

        return wf.doc.parameters || [];
    }

    // =====================================================
    // CLEAR PARAMETERS
    // =====================================================

    function clear_parameters() {

        const field = get_parameters_field();

        const rows = [];

        wf.doc.parameters = rows;

        if (field && field.grid) {

            field.df.data = rows;
            field.grid.df.data = rows;

            field.grid.refresh();
        }
    }

    // =====================================================
    // POPULATE PARAMETERS
    // =====================================================

    function populate_parameters() {

        const field = get_parameters_field();

        if (!field || !field.grid) {
            return false;
        }

        const grid = field.grid;

        if (
            !field.df.options ||
            typeof grid.add_new_row !== "function"
        ) {
            return false;
        }

        clear_parameters();

        // Identify checkbox fields
        const child_fields =
            grid.docfields ||
            field.df.fields ||
            [];

        const checkbox_fields = child_fields
            .filter(df => df.fieldtype === "Check")
            .map(df => df.fieldname);

        // Add actual grid rows
        for (const parameter of PARAMETER_LIST) {

            grid.add_new_row();

            const data = grid.df.data || [];

            const row = data[data.length - 1];

            if (!row) {
                return false;
            }

            row.parameter = parameter;

            // All checkbox fields start unchecked
            checkbox_fields.forEach(function (fieldname) {
                row[fieldname] = 0;
            });
        }

        const rows = grid.df.data || [];

        if (rows.length !== PARAMETER_LIST.length) {
            return false;
        }

        // Synchronize document and grid
        wf.doc.parameters = rows;
        field.df.data = rows;
        grid.df.data = rows;

        grid.refresh();

        return true;
    }

    // =====================================================
    // CLEAR SERVICE DETAILS
    // =====================================================

    async function clear_service_details() {

        loaded_machine = "";
        loaded_service = "";

        await set_field("service_no", "");
        await set_field("customer", "");
        await set_field("location", "");

        clear_parameters();
    }

    // =====================================================
    // FETCH SERVICE DETAILS
    // =====================================================

    async function fetch_service_details(machine_no) {

        const current_request = ++request_id;

        is_loading = true;

        try {

            // Clear previous data
            await clear_service_details();

            if (
                current_request !== request_id ||
                !machine_no
            ) {
                return;
            }

            // =========================================
            // FETCH SERVICE RECORD
            // =========================================

            let service;

            try {

                const response = await frappe.call({

                    method: "frappe.client.get_list",

                    args: {
                        doctype: "Service",

                        filters: {
                            machine_no: machine_no
                        },

                        fields: [
                            "name",
                            "customer",
                            "location"
                        ],

                        order_by: "creation desc",

                        limit_page_length: 1
                    }
                });

                if (
                    current_request !== request_id ||
                    wf.get_value("machine_no") !== machine_no
                ) {
                    return;
                }

                const services = response.message || [];

                if (!services.length) {

                    frappe.msgprint({
                        title: __("Service Not Found"),
                        message:
                            "No Service record found for Machine No: " +
                            frappe.utils.escape_html(machine_no),
                        indicator: "orange"
                    });

                    return;
                }

                service = services[0];

            } catch (error) {

                if (current_request === request_id) {

                    frappe.msgprint({
                        title: __("Service Lookup Failed"),
                        message:
                            "Unable to retrieve the Service record. " +
                            "Please verify the Service fieldnames and read permissions.",
                        indicator: "red"
                    });
                }

                return;
            }

            // =========================================
            // AUTO FILL SERVICE DETAILS
            // =========================================

            try {

                await set_field(
                    "service_no",
                    service.name
                );

                if (current_request !== request_id) return;

                await set_field(
                    "customer",
                    service.customer
                );

                if (current_request !== request_id) return;

                await set_field(
                    "location",
                    service.location
                );

                if (
                    current_request !== request_id ||
                    wf.get_value("machine_no") !== machine_no
                ) {
                    return;
                }

                loaded_machine = machine_no;
                loaded_service = service.name;

            } catch (error) {

                if (current_request === request_id) {

                    frappe.msgprint({
                        title: __("Auto-Fill Failed"),
                        message:
                            "Service record found, but its details could not be filled in the Web Form.",
                        indicator: "red"
                    });
                }

                return;
            }

            // =========================================
            // POPULATE PARAMETERS SEPARATELY
            // =========================================

            try {

                const success = populate_parameters();

                if (!success) {

                    frappe.msgprint({
                        title: __("Parameters Error"),
                        message:
                            "Service details fetched successfully, " +
                            "but the Parameters table could not be populated.",
                        indicator: "orange"
                    });
                }

            } catch (error) {

                if (current_request === request_id) {

                    frappe.msgprint({
                        title: __("Parameters Error"),
                        message:
                            "An error occurred while creating the Parameters rows.",
                        indicator: "orange"
                    });
                }
            }

        } catch (error) {

            if (current_request === request_id) {

                frappe.msgprint({
                    title: __("Web Form Error"),
                    message:
                        "Unable to prepare the Service Feedback Form.",
                    indicator: "red"
                });
            }

        } finally {

            // Always reset loading for the latest request
            if (current_request === request_id) {
                is_loading = false;
            }
        }
    }

    // =====================================================
    // INITIALIZE WEB FORM
    // =====================================================

    function initialize() {

        if (initialized) return;

        const machine_field =
            wf.get_field("machine_no");

        if (!machine_field) return;

        initialized = true;

        // =========================================
        // MACHINE NO LINK FILTER
        // =========================================

        machine_field.get_query = function () {

            return {
                filters: [
                    ["Project", "status", "=", "Open"],
                    [
                        "Project",
                        "business_property",
                        "in",
                        BUSINESS_PROPERTIES
                    ]
                ]
            };
        };

        // =========================================
        // MACHINE NO CHANGE EVENT
        // =========================================

        wf.on("machine_no", function (field, value) {

            fetch_service_details(value);

        });

        // =========================================
        // VALIDATION BEFORE SAVE
        // =========================================

        wf.validate = function () {

            const machine_no =
                wf.get_value("machine_no");

            const service_no =
                wf.get_value("service_no");

            if (!machine_no) {

                frappe.msgprint(
                    "Please select Machine No."
                );

                return false;
            }

            if (is_loading) {

                frappe.msgprint(
                    "Service details are still loading."
                );

                return false;
            }

            if (
                !service_no ||
                loaded_machine !== machine_no ||
                loaded_service !== service_no
            ) {

                frappe.msgprint(
                    "Valid Service details are not available. Please select Machine No again."
                );

                return false;
            }

            // =====================================
            // VALIDATE PARAMETERS
            // =====================================

            const parameter_field =
                get_parameters_field();

            if (
                !parameter_field ||
                !parameter_field.grid
            ) {

                frappe.msgprint(
                    "Parameters table is unavailable."
                );

                return false;
            }

            const parameters =
                get_parameter_rows();

            if (
                parameters.length !==
                PARAMETER_LIST.length
            ) {

                frappe.msgprint(
                    "All three Parameters must be present."
                );

                return false;
            }

            for (
                let i = 0;
                i < PARAMETER_LIST.length;
                i++
            ) {

                if (
                    !parameters[i] ||
                    parameters[i].parameter !==
                    PARAMETER_LIST[i]
                ) {

                    frappe.msgprint(
                        "Parameter data is missing or incorrect."
                    );

                    return false;
                }
            }

            // Keep submitted child data synchronized
            wf.doc.parameters = parameters;

            parameter_field.df.data = parameters;
            parameter_field.grid.df.data = parameters;

            // Verify the actual Web Form values
            const values = wf.get_values();

            if (
                !Array.isArray(values.parameters) ||
                values.parameters.length !==
                PARAMETER_LIST.length
            ) {

                frappe.msgprint({
                    title: __("Parameters Not Ready"),
                    message:
                        "Parameters are not included in the Web Form submission.",
                    indicator: "red"
                });

                return false;
            }

            return true;
        };

        // =========================================
        // FETCH EXISTING MACHINE
        // =========================================

        const initial_machine =
            wf.get_value("machine_no");

        // Do not overwrite answers on an existing record
        if (
            initial_machine &&
            !wf.doc.name
        ) {
            fetch_service_details(initial_machine);
        }
    }

    // Initialize immediately when fields are ready
    initialize();

    // Also initialize after Web Form load
    const previous_after_load = wf.after_load;

    wf.after_load = function () {

        if (typeof previous_after_load === "function") {
            previous_after_load.apply(this, arguments);
        }

        initialize();
    };

});
