// Copyright (c) 2024, Precihole Sports Pvt Ltd and contributors
// For license information, please see license.txt

frappe.ui.form.on("Commissioning", {
	before_save(frm) {
        const work_done = [
            'Machine foundation done according to PMT drawing. If required',
            'Install of machine as per layout',
            'Machine leveling',
            'Check electric input as per machine name plate',
            'Check all motor direction',
            'Oil filling as recommended by PMT',
            'Drill Re-Grinding machine installation',
            'Re-Grinding machine Manual',
            'Machine Manual'
        ];
        if (!frm.doc.work_done || frm.doc.work_done.length === 0){
            work_done.forEach(function(task) {
                var child = frm.add_child("work_done");
                child.task = task;
            });
        }
        frm.refresh_field("work_done");
	},

    refresh(frm) {
        if (!frm.is_new()) {
            frm.add_custom_button(__('Training Sheet'), function () {
                frappe.new_doc('Training Sheet', {
                    commissioning: frm.doc.name,
                    customer: frm.doc.customer,
                    machine_no: frm.doc.machine_no
                });
                
            }, __('Create'));

            frm.add_custom_button(__('Customer Satisfactory Feedback'), () => {
                window.open('/customer-satisfactory-/new', '_blank');
            }, __('Create'));
        }
    },

    refresh(frm) {

        if (frm.is_new()) return;

        frm.add_custom_button(
            __("Send Short Supply Email"),
            function () {
                send_short_supply_email(frm);
            },
            __("Actions")
        );

    }

});


async function send_short_supply_email(frm) {

    // =================================================
    // 1. VALIDATE DOCUMENT
    // =================================================

    if (frm.is_dirty()) {

        frappe.msgprint(
            __("Please save the Commissioning document before sending the email.")
        );

        return;
    }

    const commissioning_no = frm.doc.name;
    const machine_no = frm.doc.machine_no || "";
    const short_supply_material = frm.doc.short_supply_material || [];

    if (!short_supply_material.length) {

        frappe.msgprint(
            __("No short supply items found.")
        );

        return;
    }


    // =================================================
    // 2. FETCH EMAIL ADDRESSES FROM COMMISSIONING SETTING
    // =================================================

    let default_recipients = "";
    let default_cc = "";

    try {

        const response = await frappe.call({

            method: "frappe.client.get",

            args: {
                doctype: "Commissioning Setting",
                name: "Commissioning Setting"
            },

            freeze: true,

            freeze_message: __("Fetching Email Settings...")

        });

        const settings = response.message;

        if (!settings) {

            frappe.msgprint(
                __("Commissioning Setting not found.")
            );

            return;
        }

        default_recipients = settings.default_recipients || "";
        default_cc = settings.default_cc || "";

    } catch (error) {

        console.error("Commissioning Setting Error:", error);

        frappe.msgprint({

            title: __("Settings Error"),

            message: __(
                "Unable to fetch email addresses from Commissioning Setting. Please check the configuration and user permissions."
            ),

            indicator: "red"

        });

        return;
    }


    // =================================================
    // 3. PREPARE SHORT SUPPLY ITEMS
    // =================================================

    let rows = "";
    let sr_no = 0;

    for (const item of short_supply_material) {

        const description = frappe.utils.escape_html(
            String(item.description || "")
        );

        const qty = flt(item.qty);

        if (!description && !qty) {
            continue;
        }

        sr_no++;

        rows += `

            <tr>

                <td style="
                    border:1px solid #ccc;
                    padding:8px;
                    text-align:center;
                ">
                    ${sr_no}
                </td>

                <td style="
                    border:1px solid #ccc;
                    padding:8px;
                    text-align:left;
                    overflow-wrap:break-word;
                ">
                    ${description}
                </td>

                <td style="
                    border:1px solid #ccc;
                    padding:8px;
                    text-align:center;
                ">
                    ${qty}
                </td>

            </tr>

        `;

    }

    if (!sr_no) {

        frappe.msgprint(
            __("No valid short supply details found.")
        );

        return;
    }


    // =================================================
    // 4. PREPARE EMAIL SUBJECT
    // =================================================

    const subject =
        `Short Supply Material - ${commissioning_no}`;


    // =================================================
    // 5. PREPARE EMAIL BODY
    // =================================================

    const message = `

        <div style="
            font-family:Arial, sans-serif;
            font-size:14px;
            color:#333;
            line-height:1.6;
        ">

            <p>Dear Sales Team,</p>

            <p>
                The following short supply materials have been
                identified during commissioning.
                Kindly arrange the required materials at the earliest.
            </p>

            <p>

                <b>Commissioning No:</b>
                ${frappe.utils.escape_html(commissioning_no)}

                <br>

                <b>Machine No:</b>
                ${frappe.utils.escape_html(machine_no)}

            </p>

            <table style="
                width:100%;
                border-collapse:collapse;
                table-layout:fixed;
            ">

                <thead>

                    <tr style="background:#f2f2f2;">

                        <th style="
                            width:15%;
                            border:1px solid #ccc;
                            padding:8px;
                            text-align:center;
                        ">
                            Sr. No.
                        </th>

                        <th style="
                            width:65%;
                            border:1px solid #ccc;
                            padding:8px;
                            text-align:left;
                        ">
                            Description
                        </th>

                        <th style="
                            width:20%;
                            border:1px solid #ccc;
                            padding:8px;
                            text-align:center;
                        ">
                            Qty
                        </th>

                    </tr>

                </thead>

                <tbody>

                    ${rows}

                </tbody>

            </table>

            <p style="margin-top:20px;">
                Kindly review and arrange the above-mentioned
                materials at the earliest.
            </p>

            <p>

                Thanks &amp; Regards,<br>

                <b>Commissioning Department</b><br>

                Precihole Machine Tools Pvt. Ltd.

            </p>

        </div>

    `;


    // =================================================
    // 6. CONVERT EMAIL ADDRESSES INTO A UNIQUE LIST
    // =================================================

    function get_email_list(value) {

        const emails = String(value || "")
            .split(/[,;\n]+/)
            .map(email => email.trim())
            .filter(Boolean);

        return [...new Map(

            emails.map(email => [
                email.toLowerCase(),
                email
            ])

        ).values()];

    }


    // =================================================
    // 7. EMAIL VALIDATION
    // =================================================

    function is_valid_email(email) {

        return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email);

    }


    // =================================================
    // 8. CREATE EMAIL DIALOG
    // =================================================

    let sending = false;

    const dialog = new frappe.ui.Dialog({

        title: __("Send Short Supply Email"),

        fields: [

            {
                label: __("Recipients"),

                fieldname: "recipients",

                fieldtype: "Small Text",

                default: default_recipients,

                reqd: 1,

                description: __(
                    "Default recipients are fetched from Commissioning Setting. You can add or modify email addresses."
                )
            },

            {
                label: __("CC"),

                fieldname: "cc",

                fieldtype: "Small Text",

                default: default_cc,

                description: __(
                    "Default CC email addresses are fetched from Commissioning Setting."
                )
            },

            {
                fieldtype: "Section Break"
            },

            {
                label: __("Subject"),

                fieldname: "subject",

                fieldtype: "Data",

                default: subject,

                read_only: 1
            }

        ],

        primary_action_label: __("Send Email"),

        primary_action: async function (values) {

            if (sending) return;


            // =========================================
            // 9. GET FINAL EMAIL ADDRESSES
            // =========================================

            const recipients = get_email_list(
                values.recipients
            );

            const recipient_keys = new Set(
                recipients.map(email => email.toLowerCase())
            );

            const cc = get_email_list(
                values.cc
            ).filter(
                email => !recipient_keys.has(
                    email.toLowerCase()
                )
            );


            // =========================================
            // 10. VALIDATE RECIPIENTS
            // =========================================

            if (!recipients.length) {

                frappe.msgprint(
                    __("Please enter at least one recipient email address.")
                );

                return;
            }

            const invalid_emails = [

                ...recipients,

                ...cc

            ].filter(
                email => !is_valid_email(email)
            );

            if (invalid_emails.length) {

                frappe.msgprint({

                    title: __("Invalid Email Address"),

                    message:
                        __("Please correct the following email addresses:") +

                        "<br><br>" +

                        invalid_emails.map(
                            email => frappe.utils.escape_html(email)
                        ).join("<br>"),

                    indicator: "red"

                });

                return;
            }


            // =========================================
            // 11. CHECK UNSAVED CHANGES
            // =========================================

            if (frm.is_dirty()) {

                frappe.msgprint(
                    __("Please save the Commissioning document before sending the email.")
                );

                return;
            }


            // =========================================
            // 12. PREVENT MULTIPLE CLICKS
            // =========================================

            sending = true;

            dialog.get_primary_btn().prop(
                "disabled",
                true
            );


            // =========================================
            // 13. SEND EMAIL
            // =========================================

            try {

                const response = await frappe.call({

                    method:
                        "frappe.core.doctype.communication.email.make",

                    args: {

                        doctype: "Commissioning",

                        name: commissioning_no,

                        recipients: recipients.join(", "),

                        cc: cc.join(", "),

                        subject: subject,

                        content: message,

                        communication_medium: "Email",

                        send_email: 1

                    },

                    freeze: true,

                    freeze_message:
                        __("Sending Short Supply Email...")

                });

                if (response.exc) {

                    throw new Error(
                        "Email could not be queued."
                    );

                }

                dialog.hide();


                // =====================================
                // 14. SUCCESS MESSAGE
                // =====================================

                frappe.msgprint({

                    title: __("Email Queued"),

                    message:

                        __("Short Supply notification has been queued successfully.") +

                        "<br><br><b>To:</b><br>" +

                        recipients.map(
                            email => frappe.utils.escape_html(email)
                        ).join("<br>") +

                        (
                            cc.length
                                ? "<br><br><b>CC:</b><br>" +

                                  cc.map(
                                      email => frappe.utils.escape_html(email)
                                  ).join("<br>")
                                : ""
                        ),

                    indicator: "green"

                });

                frm.reload_doc();


            } catch (error) {


                // =====================================
                // 15. ERROR HANDLING
                // =====================================

                console.error(
                    "Short Supply Email Error:",
                    error
                );

                frappe.msgprint({

                    title: __("Email Failed"),

                    message: __(
                        "Unable to send Short Supply notification. Please check email configuration and user permissions."
                    ),

                    indicator: "red"

                });

            } finally {

                sending = false;

                dialog.get_primary_btn().prop(
                    "disabled",
                    false
                );

            }

        }

    });


    // =================================================
    // 16. DISPLAY EMAIL DIALOG
    // =================================================

    dialog.show();

}